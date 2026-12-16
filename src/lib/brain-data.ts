import { createClient } from "@/lib/supabase/server";
import { getIndustryConfig } from "@/lib/industries";

export type BrainDataSource =
  | "business"
  | "orders"
  | "inventory"
  | "suppliers"
  | "order_items"
  | "customers";

export type BrainDataFailure = "read_failed" | "invalid_result";

/** A safe, typed failure for required Business Brain inputs. */
export class BrainDataUnavailableError extends Error {
  constructor(
    readonly source: BrainDataSource,
    readonly failure: BrainDataFailure,
  ) {
    super("Business intelligence could not be loaded reliably.");
    this.name = "BrainDataUnavailableError";
  }
}

type QueryResult = {
  data?: unknown;
  error?: unknown;
  count?: unknown;
};

type Row = Record<string, unknown>;

function isRecord(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertQuerySucceeded(
  source: BrainDataSource,
  result: unknown,
): asserts result is QueryResult {
  if (!isRecord(result)) {
    throw new BrainDataUnavailableError(source, "invalid_result");
  }
  if (result.error != null) {
    // Do not retain or expose provider details in the error sent to the route.
    throw new BrainDataUnavailableError(source, "read_failed");
  }
}

function requireRows(source: BrainDataSource, result: unknown): Row[] {
  assertQuerySucceeded(source, result);
  if (!Array.isArray(result.data) || !result.data.every(isRecord)) {
    throw new BrainDataUnavailableError(source, "invalid_result");
  }
  return result.data;
}

function requireNumber(source: BrainDataSource, value: unknown): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(parsed)) {
    throw new BrainDataUnavailableError(source, "invalid_result");
  }
  return parsed;
}

function nullableNumber(source: BrainDataSource, value: unknown): number | null {
  return value === null ? null : requireNumber(source, value);
}

function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

// Same UTC date windows as the existing Business Brain calculations.
function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getBrainData(businessId: string) {
  if (typeof businessId !== "string" || businessId.trim() === "") {
    throw new BrainDataUnavailableError("business", "invalid_result");
  }

  const supabase = await createClient();

  // 1. Business Info
  const businessResult = await supabase
    .from("businesses")
    .select("name, currency_code, industry")
    .eq("id", businessId)
    .single();
  assertQuerySucceeded("business", businessResult);
  const business = businessResult.data;
  if (
    !isRecord(business) ||
    typeof business.name !== "string" ||
    business.name.trim() === "" ||
    typeof business.currency_code !== "string" ||
    business.currency_code.trim() === "" ||
    (business.industry !== null && typeof business.industry !== "string")
  ) {
    throw new BrainDataUnavailableError("business", "invalid_result");
  }

  // 2. Revenue & Orders
  const windowEnd = todayUTC();
  const windowStart = addDays(windowEnd, -29);
  const previousEnd = addDays(windowStart, -1);
  const previousStart = addDays(previousEnd, -29);

  const ordersResult = await supabase
    .from("orders")
    .select("total_amount, order_date")
    .eq("business_id", businessId)
    .not("status", "in", '("draft","cancelled")')
    .gte("order_date", previousStart)
    .lte("order_date", windowEnd);
  const orders = requireRows("orders", ordersResult);
  for (const order of orders) {
    requireNumber("orders", order.total_amount);
    if (!isDateOnly(order.order_date)) {
      throw new BrainDataUnavailableError("orders", "invalid_result");
    }
  }

  let currentRevenue = 0;
  let currentGrossSales = 0;
  let currentReturns = 0;
  let currentOrdersCount = 0;

  let previousRevenue = 0;
  let previousGrossSales = 0;
  let previousReturns = 0;
  let previousOrdersCount = 0;

  for (const order of orders) {
    const amount = requireNumber("orders", order.total_amount);
    const orderDate = order.order_date as string;
    const isCurrent = orderDate >= windowStart && orderDate <= windowEnd;
    const isPrevious = orderDate >= previousStart && orderDate <= previousEnd;

    if (isCurrent) {
      if (amount > 0) {
        currentGrossSales += amount;
        currentOrdersCount++;
      } else if (amount < 0) {
        currentReturns += Math.abs(amount);
      }
    } else if (isPrevious) {
      if (amount > 0) {
        previousGrossSales += amount;
        previousOrdersCount++;
      } else if (amount < 0) {
        previousReturns += Math.abs(amount);
      }
    }
  }

  currentRevenue = currentGrossSales - currentReturns;
  previousRevenue = previousGrossSales - previousReturns;
  const revenueChange =
    previousRevenue > 0
      ? ((currentRevenue - previousRevenue) / previousRevenue) * 100
      : null;
  const averageOrderValue =
    currentOrdersCount > 0 ? currentRevenue / currentOrdersCount : 0;

  // 3. Inventory
  const inventoryResult = await supabase
    .from("inventory")
    .select(
      `
      product_id,
      quantity,
      reorder_level,
      unit_cost,
      product:products ( name, category )
    `,
    )
    .eq("business_id", businessId);
  const inventory = requireRows("inventory", inventoryResult);
  for (const item of inventory) {
    if (typeof item.product_id !== "string" || item.product_id.trim() === "") {
      throw new BrainDataUnavailableError("inventory", "invalid_result");
    }
    requireNumber("inventory", item.quantity);
    nullableNumber("inventory", item.reorder_level);
    requireNumber("inventory", item.unit_cost);
  }

  let inventoryValue = 0;
  const inventoryCount = inventory.length;
  const lowStock: {
    productId: string;
    productName: string;
    quantity: number;
    reorderLevel: number;
  }[] = [];

  for (const item of inventory) {
    const quantity = requireNumber("inventory", item.quantity);
    const unitCost = requireNumber("inventory", item.unit_cost);
    const reorderLevel = nullableNumber("inventory", item.reorder_level) ?? 0;

    inventoryValue += quantity * unitCost;

    if (item.reorder_level !== null && quantity <= reorderLevel) {
      const product = isRecord(item.product) ? item.product : {};
      lowStock.push({
        productId: item.product_id as string,
        productName: typeof product.name === "string" ? product.name : "Unknown Product",
        quantity,
        reorderLevel,
      });
    }
  }

  // 4. Suppliers
  const suppliersResult = await supabase
    .from("suppliers")
    .select("id, name, reliability, average_lead_time, status")
    .eq("business_id", businessId);
  const suppliers = requireRows("suppliers", suppliersResult);
  for (const supplier of suppliers) {
    if (
      typeof supplier.id !== "string" ||
      supplier.id.trim() === "" ||
      typeof supplier.name !== "string" ||
      typeof supplier.status !== "string"
    ) {
      throw new BrainDataUnavailableError("suppliers", "invalid_result");
    }
    nullableNumber("suppliers", supplier.reliability);
    nullableNumber("suppliers", supplier.average_lead_time);
  }

  const suppliersCount = suppliers.length;
  const supplierRisks = [];

  for (const supplier of suppliers) {
    const leadTime = nullableNumber("suppliers", supplier.average_lead_time);
    const reliability = nullableNumber("suppliers", supplier.reliability);
    const status = (supplier.status as string).toLowerCase();

    let riskScore = 0;
    if (leadTime !== null && leadTime >= 10) riskScore += 1;
    if (reliability !== null && reliability < 80) riskScore += 1;
    if (["poor", "inactive", "watch", "risk", "delayed"].some((term) => status.includes(term))) {
      riskScore += 2;
    }

    if (riskScore > 0) {
      supplierRisks.push({
        id: supplier.id as string,
        name: supplier.name as string,
        reliability,
        leadTime,
        riskScore,
      });
    }
  }

  supplierRisks.sort((a, b) => b.riskScore - a.riskScore);

  // 5. Top Products (Current Window)
  const orderItemsResult = await supabase
    .from("order_items")
    .select(
      `
      product_id,
      quantity,
      total_amount,
      order:orders!inner(business_id, status, order_date),
      product:products(name, category)
    `,
    )
    .eq("order.business_id", businessId)
    .not("order.status", "in", '("draft","cancelled")')
    .gt("total_amount", 0) // Only original sales line items
    .gte("order.order_date", windowStart)
    .lte("order.order_date", windowEnd);
  const orderItems = requireRows("order_items", orderItemsResult);
  for (const item of orderItems) {
    if (item.product_id !== null && typeof item.product_id !== "string") {
      throw new BrainDataUnavailableError("order_items", "invalid_result");
    }
    requireNumber("order_items", item.quantity);
    requireNumber("order_items", item.total_amount);
  }

  const productSales = new Map<
    string,
    { revenue: number; quantity: number; name: string; category: string | null }
  >();

  for (const item of orderItems) {
    if (typeof item.product_id !== "string" || item.product_id.trim() === "") continue;
    const product = isRecord(item.product) ? item.product : {};
    const amount = requireNumber("order_items", item.total_amount);
    const quantity = requireNumber("order_items", item.quantity);

    const existing = productSales.get(item.product_id) ?? {
      revenue: 0,
      quantity: 0,
      name: typeof product.name === "string" ? product.name : "Unknown Product",
      category: typeof product.category === "string" ? product.category : null,
    };
    existing.revenue += amount;
    existing.quantity += quantity;
    productSales.set(item.product_id, existing);
  }

  const topProducts = [...productSales.entries()]
    .map(([id, values]) => ({
      id,
      name: values.name,
      category: values.category,
      revenue: values.revenue,
      quantity: values.quantity,
      lowStock: lowStock.some((item) => item.productId === id),
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // 6. Customers
  const customersResult = await supabase
    .from("customers")
    .select("*", { count: "exact", head: true })
    .eq("business_id", businessId)
    .eq("is_active", true);
  assertQuerySucceeded("customers", customersResult);
  if (
    typeof customersResult.count !== "number" ||
    !Number.isInteger(customersResult.count) ||
    customersResult.count < 0
  ) {
    throw new BrainDataUnavailableError("customers", "invalid_result");
  }
  const activeCustomersCount = customersResult.count;

  let connectedSignals = 0;
  if (currentOrdersCount > 0) connectedSignals++;
  if (topProducts.length > 0) connectedSignals++;
  if (inventoryCount > 0) connectedSignals++;
  if (suppliersCount > 0) connectedSignals++;
  if (activeCustomersCount > 0) connectedSignals++;

  return {
    businessName: business.name,
    currencyCode: business.currency_code,
    industryConfig: getIndustryConfig(business.industry),
    currentRevenue,
    previousRevenue,
    revenueChange,
    currentOrdersCount,
    previousOrdersCount,
    averageOrderValue,
    inventoryValue,
    inventoryCount,
    lowStock: lowStock
      .sort((a, b) => b.reorderLevel - b.quantity - (a.reorderLevel - a.quantity))
      .slice(0, 10),
    topProducts,
    supplierRisks: supplierRisks.slice(0, 5),
    suppliersCount,
    datasetsCount: 0,
    readyDatasetsCount: 0,
    connectedSignals,
    events: [],
    recommendations: [],
  };
}
