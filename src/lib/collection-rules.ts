/**
 * Translates between the ruleSet-style editor model
 * ({ appliedDisjunctively, rules: [{ column, relation, condition }] })
 * and Shopify's 2026-07+ typed collection source conditions.
 */
import type { CollectionRule, RuleColumn, RuleRelation } from "./validators";

type StringRelation = "EQUALS" | "NOT_EQUALS" | "CONTAINS" | "DOES_NOT_CONTAIN" | "STARTS_WITH" | "ENDS_WITH";

const toStringRelation = (r: RuleRelation): StringRelation =>
  r === "NOT_CONTAINS" ? "DOES_NOT_CONTAIN" : (r as StringRelation);
const fromStringRelation = (r: string): RuleRelation => (r === "DOES_NOT_CONTAIN" ? "NOT_CONTAINS" : (r as RuleRelation));

const WEIGHT_UNITS: Record<string, "GRAMS" | "KILOGRAMS" | "OUNCES" | "POUNDS"> = {
  g: "GRAMS",
  gram: "GRAMS",
  grams: "GRAMS",
  kg: "KILOGRAMS",
  kgs: "KILOGRAMS",
  kilogram: "KILOGRAMS",
  kilograms: "KILOGRAMS",
  oz: "OUNCES",
  ounce: "OUNCES",
  ounces: "OUNCES",
  lb: "POUNDS",
  lbs: "POUNDS",
  pound: "POUNDS",
  pounds: "POUNDS",
};
const WEIGHT_SUFFIX: Record<string, string> = { GRAMS: "g", KILOGRAMS: "kg", OUNCES: "oz", POUNDS: "lb" };

/** Parses "1.5 kg" -> { value: 1.5, unit: "KILOGRAMS" }. Defaults to kilograms. */
export function parseWeight(input: string) {
  const m = input.trim().match(/^(-?\d+(?:\.\d+)?)\s*([a-zA-Z]*)$/);
  const value = m ? Number.parseFloat(m[1]) : Number.parseFloat(input);
  const unit = (m?.[2] && WEIGHT_UNITS[m[2].toLowerCase()]) || "KILOGRAMS";
  return { value, unit };
}

/** Builds a CollectionSourceInclusionConditionInput (one-of) from an editor rule. */
export function ruleToConditionInput(rule: CollectionRule, currencyCode: string): Record<string, unknown> {
  const values = [rule.condition];
  const textCondition = { matchType: "ANY", relation: toStringRelation(rule.relation), values };
  const money = (v: string) => ({ amount: v, currencyCode });

  switch (rule.column as RuleColumn) {
    case "TAG":
      return {
        productTag: {
          matchType: "ANY",
          relation: rule.relation === "NOT_EQUALS" ? "NOT_TAGGED_WITH" : "TAGGED_WITH",
          values,
        },
      };
    case "TITLE":
      return { productTitle: textCondition };
    case "TYPE":
      return { productType: textCondition };
    case "VENDOR":
      return { productVendor: textCondition };
    case "VARIANT_TITLE":
      return { variantTitle: textCondition };
    case "VARIANT_PRICE":
      return { variantPrice: { relation: rule.relation, value: money(rule.condition) } };
    case "VARIANT_COMPARE_AT_PRICE":
      return {
        variantCompareAtPrice:
          rule.relation === "IS_SET" || rule.relation === "IS_NOT_SET"
            ? { relation: rule.relation }
            : { relation: rule.relation, value: money(rule.condition) },
      };
    case "VARIANT_WEIGHT":
      return { variantWeight: { relation: rule.relation, value: parseWeight(rule.condition) } };
    case "VARIANT_INVENTORY":
      return { variantInventory: { relation: rule.relation, value: Number.parseInt(rule.condition, 10) } };
  }
}

/** Shape of a condition as returned by COLLECTION_DETAIL_QUERY (aliased per type). */
export interface ConditionNode {
  __typename: string;
  id: string;
  values?: string[];
  tagRelation?: string;
  titleRelation?: string;
  typeRelation?: string;
  vendorRelation?: string;
  variantTitleRelation?: string;
  priceRelation?: string;
  price?: { amount: string };
  compareAtRelation?: string;
  compareAt?: { amount: string } | null;
  weightRelation?: string;
  weight?: { value: number; unit: string };
  inventoryRelation?: string;
  inventory?: number;
}

/** Converts a Shopify condition back into an editor rule. Returns null for types the editor can't show. */
export function conditionToRule(c: ConditionNode): CollectionRule | null {
  const first = c.values?.[0] ?? "";
  switch (c.__typename) {
    case "CollectionSourceInclusionConditionProductTag":
      return { column: "TAG", relation: c.tagRelation === "NOT_TAGGED_WITH" ? "NOT_EQUALS" : "EQUALS", condition: first };
    case "CollectionSourceInclusionConditionProductTitle":
      return { column: "TITLE", relation: fromStringRelation(c.titleRelation ?? "EQUALS"), condition: first };
    case "CollectionSourceInclusionConditionProductType":
      return { column: "TYPE", relation: fromStringRelation(c.typeRelation ?? "EQUALS"), condition: first };
    case "CollectionSourceInclusionConditionProductVendor":
      return { column: "VENDOR", relation: fromStringRelation(c.vendorRelation ?? "EQUALS"), condition: first };
    case "CollectionSourceInclusionConditionVariantTitle":
      return {
        column: "VARIANT_TITLE",
        relation: fromStringRelation(c.variantTitleRelation ?? "EQUALS"),
        condition: first,
      };
    case "CollectionSourceInclusionConditionVariantPrice":
      return {
        column: "VARIANT_PRICE",
        relation: (c.priceRelation ?? "EQUALS") as RuleRelation,
        condition: c.price?.amount ?? "",
      };
    case "CollectionSourceInclusionConditionVariantCompareAtPrice":
      return {
        column: "VARIANT_COMPARE_AT_PRICE",
        relation: (c.compareAtRelation ?? "EQUALS") as RuleRelation,
        condition: c.compareAt?.amount ?? "",
      };
    case "CollectionSourceInclusionConditionVariantWeight":
      return {
        column: "VARIANT_WEIGHT",
        relation: (c.weightRelation ?? "EQUALS") as RuleRelation,
        condition: c.weight ? `${c.weight.value} ${WEIGHT_SUFFIX[c.weight.unit] ?? "kg"}` : "",
      };
    case "CollectionSourceInclusionConditionVariantInventory":
      return {
        column: "VARIANT_INVENTORY",
        relation: (c.inventoryRelation ?? "EQUALS") as RuleRelation,
        condition: String(c.inventory ?? 0),
      };
    default:
      return null;
  }
}

export interface SourceNode {
  __typename: string;
  id?: string;
  title?: string;
  inclusion?: { matchType?: "ALL" | "ANY" | null; conditions: ConditionNode[] | { __typename: string }[] };
}

/** A collection is "automated" when any of its sources carries conditions. */
export function collectionTypeFromSources(sources: SourceNode[] | undefined): "MANUAL" | "AUTOMATED" {
  return (sources ?? []).some(
    (s) => s.__typename !== "CollectionConditionsSource" || (s.inclusion?.conditions?.length ?? 0) > 0,
  )
    ? "AUTOMATED"
    : "MANUAL";
}
