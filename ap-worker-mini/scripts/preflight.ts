// Runs before `npm run deploy`: refuses missing or all-zero resource IDs.
if (process.argv[2] !== "production") throw Error("Select production");
const id = process.env.AP_MINI_D1_ID ?? "";
const hd = process.env.AP_MINI_HD_ID ?? "";
if (
  !/^[0-9a-f-]{36}$/i.test(id) ||
  !/^[0-9a-f]{32}$/i.test(hd) ||
  !/[1-9a-f]/i.test(id) ||
  !/[1-9a-f]/i.test(hd)
)
  throw Error(
    "Missing resource IDs. Set AP_MINI_D1_ID and AP_MINI_HD_ID to the ap-worker-mini D1 and Hyperdrive IDs.",
  );

export {};
