import { test, expect } from "@playwright/test";

test.describe("tanpa login", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("halaman /vault dialihkan ke /masuk", async ({ page }) => {
    await page.goto("/vault");
    await expect(page).toHaveURL(/\/masuk/);
  });

  test("halaman /admin/pengguna dialihkan ke /masuk", async ({ page }) => {
    await page.goto("/admin/pengguna");
    await expect(page).toHaveURL(/\/masuk/);
  });

  test("POST /api/v1/credentials ditolak 401 RFC 9457 tanpa menambah data", async ({
    page,
  }) => {
    const res = await page.request.post("/api/v1/credentials", {
      data: {
        service: "ilegal-tanpa-sesi.uji.local",
        category: "work",
        username: "anon",
        encryptedSecret: "U2FsdGVkX19IllegalAnon123=",
        isActive: true,
      },
    });
    expect(res.status()).toBe(401);
    expect(res.headers()["content-type"]).toContain("application/problem+json");
  });

  test("GET / memuat header keamanan CSP dan X-Content-Type-Options: nosniff", async ({
    page,
  }) => {
    const res = await page.request.get("/");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-security-policy"]).toBeTruthy();
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["x-powered-by"]).toBeUndefined();
  });
});

test.describe("sebagai pengguna1 (PENGGUNA)", () => {
  test.use({ storageState: "playwright/.auth/pengguna1.json" });

  test("peran salah: GET /api/v1/pengguna ditolak 403 tanpa daftar email", async ({
    page,
  }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(403);
    expect(await res.text()).not.toContain("@uji.local");
  });

  test("peran salah: halaman /admin/pengguna menampilkan 403 — Akses Ditolak", async ({
    page,
  }) => {
    await page.goto("/admin/pengguna");
    await expect(page.getByRole("heading", { name: /403 — Akses Ditolak/i })).toBeVisible();
  });

  test("IDOR: objek milik pengguna2 (#9002) menghasilkan 404 tanpa membocorkan data", async ({
    page,
  }) => {
    const resGet = await page.request.get("/api/v1/credentials/9002");
    expect(resGet.status()).toBe(404);
    expect(await resGet.text()).not.toContain("fin-gateway.uji.local");

    const resPatch = await page.request.patch("/api/v1/credentials/9002", {
      data: { isActive: false },
    });
    expect(resPatch.status()).toBe(404);

    const resDel = await page.request.delete("/api/v1/credentials/9002");
    expect(resDel.status()).toBe(404);
  });

  test("IDOR halaman: GET /vault/9002 menampilkan Kredensial Tidak Ditemukan tanpa data pengguna2", async ({
    page,
  }) => {
    await page.goto("/vault/9002");
    await expect(page.getByRole("heading", { name: /Kredensial Tidak Ditemukan/i })).toBeVisible();
    expect(await page.content()).not.toContain("fin-gateway.uji.local");
  });

  test("relasi AuditLog: DELETE /api/v1/credentials/9001 ditolak 409 Conflict", async ({
    page,
  }) => {
    const res = await page.request.delete("/api/v1/credentials/9001");
    expect(res.status()).toBe(409);
    expect(res.headers()["content-type"]).toContain("application/problem+json");
  });
});

test.describe("sebagai admin (kontrol positif)", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });

  test("GET /api/v1/pengguna mengembalikan 200 OK berisi akun sintetis", async ({
    page,
  }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBe(3);
  });
});
