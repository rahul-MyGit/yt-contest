export async function GET() {
  return Response.json({
    ok: true,
    service: "yt-contest",
    timestamp: new Date().toISOString()
  });
}
