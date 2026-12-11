"use client";

import Link from "next/link";
import { Percent, Package, Truck } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const TYPES = [
  {
    href: "/discounts/new/basic",
    title: "Amount off products / order",
    desc: "A percentage or fixed amount off selected products, collections, or the whole order.",
    icon: Percent,
  },
  {
    href: "/discounts/new/bxgy",
    title: "Buy X get Y",
    desc: "Give a free or discounted item when customers buy qualifying items.",
    icon: Package,
  },
  {
    href: "/discounts/new/free-shipping",
    title: "Free shipping",
    desc: "Offer free shipping, optionally with a minimum purchase or country list.",
    icon: Truck,
  },
];

export default function NewDiscountChooser() {
  return (
    <div className="space-y-6">
      <PageHeader title="New discount" description="Pick a discount type. You can choose code or automatic on the next step." />
      <div className="grid gap-3 md:grid-cols-3">
        {TYPES.map(({ href, title, desc, icon: Icon }) => (
          <Link key={href} href={href}>
            <Card className="h-full transition hover:border-primary hover:shadow-sm">
              <CardHeader className="flex flex-row items-center gap-3 space-y-0">
                <Icon className="size-5 text-primary" />
                <CardTitle className="text-base">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
