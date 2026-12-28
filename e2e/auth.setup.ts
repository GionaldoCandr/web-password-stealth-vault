import { test as setup, expect } from "@playwright/test";

const AKUN = ["pengguna1", "pengguna2", "admin"] as const;

for (const akun of AKUN) {
  setup(`masuk sebagai ${akun}`, async ({ page }) => {
    await page.goto("/masuk");
    await page.getByLabel("Email").fill(`${akun}@uji.local`);
    await page.getByLabel("Kata Sandi").fill(process.env.SANDI_UJI ?? "");
    await page.getByRole("button", { name: "Masuk ke Brankas" }).click();
    await expect(page).toHaveURL(/\/vault/);
    await page.context().storageState({ path: `playwright/.auth/${akun}.json` });
  });
}
