import crypto from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { STAGED_UPLOADS_CREATE_MUTATION } from "@/lib/graphql/uploads";
import { shopifyAdminQuery } from "@/lib/shopify";
import { HttpError, handle, readJson } from "@/lib/server/api";
import { MAX_UPLOAD_BYTES, uploadResourceSchema } from "@/lib/validators";

const PROXY_UPLOAD_LIMIT = 10 * 1024 * 1024;

const requestSchema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(3).max(255),
  fileSize: z.coerce.number().int().min(1).max(MAX_UPLOAD_BYTES).optional(),
  resource: uploadResourceSchema.default("IMAGE"),
  httpMethod: z.enum(["POST", "PUT"]).default("POST"),
});

interface StagedTarget {
  url: string;
  resourceUrl: string;
  parameters: { name: string; value: string }[];
}

async function createStagedTarget(body: z.infer<typeof requestSchema>): Promise<StagedTarget> {
  const data = await shopifyAdminQuery<{ stagedUploadsCreate: { stagedTargets: StagedTarget[] | null } }>({
    query: STAGED_UPLOADS_CREATE_MUTATION,
    variables: {
      input: [
        {
          filename: body.filename,
          mimeType: body.mimeType,
          resource: body.resource,
          httpMethod: body.httpMethod,
          ...(body.fileSize ? { fileSize: String(body.fileSize) } : {}),
        },
      ],
    },
  });
  const target = data.stagedUploadsCreate.stagedTargets?.[0];
  if (!target) throw new HttpError(502, "stagedUploadsCreate returned no target");
  return target;
}

/**
 * POST /api/uploads
 *
 * Two modes:
 *  - multipart/form-data: proxies small (<10 MB) files to Shopify's staged URL
 *    and returns `{ resourceUrl, filename }` so the client can use it as
 *    `originalSource` on productSet. Keeps credentials server-side.
 *  - JSON: returns the staged target so the client can PUT large files directly.
 */
export const POST = handle(async (req: Request) => {
  const contentType = req.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Missing file field");
    if (file.size > PROXY_UPLOAD_LIMIT) {
      throw new HttpError(
        413,
        `File is larger than the proxy limit (${PROXY_UPLOAD_LIMIT / 1024 / 1024} MB). Request a staged target with JSON and upload directly.`,
      );
    }

    const resource = uploadResourceSchema.parse(form.get("resource") ?? "IMAGE");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_") || `upload-${crypto.randomUUID()}`;

    const target = await createStagedTarget({
      filename: safeName,
      mimeType: file.type || "application/octet-stream",
      fileSize: file.size,
      resource,
      httpMethod: "POST",
    });

    const uploadForm = new FormData();
    for (const p of target.parameters) uploadForm.set(p.name, p.value);
    uploadForm.append("file", file, safeName);

    const uploadRes = await fetch(target.url, { method: "POST", body: uploadForm });
    if (!uploadRes.ok) {
      const text = await uploadRes.text();
      throw new HttpError(502, `Staged upload failed (${uploadRes.status}): ${text.slice(0, 200)}`);
    }

    return NextResponse.json({ resourceUrl: target.resourceUrl, filename: safeName, mimeType: file.type });
  }

  const body = requestSchema.parse(await readJson(req));
  return NextResponse.json(await createStagedTarget(body));
});
