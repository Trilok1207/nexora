import { dbInfo, scalar } from "@/lib/db";
import { gatewayStatus } from "@/lib/ai/gateway";
import { billingStatus } from "@/lib/billing";

export const dynamic = "force-dynamic";

const startedAt = Date.now();

export async function GET() {
  try {
    const users = Number((await scalar<number>("SELECT COUNT(*) FROM users")) ?? 0);
    const info = await dbInfo();
    return Response.json(
      {
        status: "ok",
        service: "nexora",
        version: "0.1.0",
        uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
        database: {
          reachable: true,
          engine: info.engine,
          schema: info.schema,
          migrations: info.migrations,
          members: users,
        },
        capabilities: {
          ai: gatewayStatus(),
          billing: billingStatus(),
          email: { configured: Boolean(process.env.RESEND_API_KEY?.trim()) },
        },
        timestamp: new Date().toISOString(),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { status: "error", message: (error as Error).message, timestamp: new Date().toISOString() },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
