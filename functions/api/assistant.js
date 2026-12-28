export async function onRequest(context) {
  if (!context.env.AI_ASSISTANT) {
    return Response.json({ error: "Joy Hub AI is temporarily unavailable." }, { status: 503 });
  }
  return context.env.AI_ASSISTANT.fetch(context.request);
}
