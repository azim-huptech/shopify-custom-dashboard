import { PageHeader } from "@/components/page-header";
import { ProductForm } from "@/components/product-form";

export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="New product" description="Fill in the details and press Create. Saved through Shopify's productSet." />
      <ProductForm />
    </div>
  );
}
