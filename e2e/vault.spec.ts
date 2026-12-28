import { test, expect } from "@playwright/test";

test.use({ storageState: "playwright/.auth/pengguna1.json" });

test("alur inti: pengguna menambah kredensial dan melihatnya tetap tersimpan setelah reload", async ({
  page,
}) => {
  await page.goto("/vault");

  await page.getByLabel(/Nama Layanan \/ Domain Web/i).fill("e2e-portal.uji.local");
  await page.getByLabel(/Kategori Vault/i).selectOption("work");
  await page.getByLabel(/Username \/ Akun Pengguna/i).fill("op-e2e-01");
  await page
    .getByLabel(/Ciphertext AES-GCM/i)
    .fill("U2FsdGVkX19PlaywrightE2ECipher=");
  await page.getByRole("button", { name: "Simpan Kredensial ke Brankas" }).click();

  await expect(
    page.getByText("Kredensial baru berhasil disimpan secara persisten ke PostgreSQL.")
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "e2e-portal.uji.local" })).toBeVisible();
});
