import { PageHeader } from "@/components/page-header";
import { CollectionForm } from "@/components/collection-form";

export default function NewCollectionPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="New collection" />
      <CollectionForm />
    </div>
  );
}
