const res = await fetch(process.env.TARGET ?? "http://localhost:3000/");
await res.body?.cancel();

const wajib = [
  "content-security-policy",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
];

let gagal = 0;

for (const h of wajib) {
  const ada = res.headers.has(h);
  console.log(`${ada ? "OK  " : "HILANG"} ${h}`);
  if (!ada) gagal++;
}

if (res.headers.has("x-powered-by")) {
  console.log(`BOCOR x-powered-by: ${res.headers.get("x-powered-by")}`);
  gagal++;
}

process.exitCode = gagal ? 1 : 0;
