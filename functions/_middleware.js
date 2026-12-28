export async function onRequest(context) {
  const url = new URL(context.request.url);
  const canonicalHost = "joyhub-entertainment.pages.dev";

  // Appwrite only has the permanent Pages hostname registered as a Web platform.
  // Redirect every per-deployment Pages hostname before the app's SDK can run.
  if (
    url.hostname !== canonicalHost &&
    url.hostname.endsWith(".joyhub-entertainment.pages.dev")
  ) {
    url.hostname = canonicalHost;
    return Response.redirect(url.toString(), 308);
  }

  return context.next();
}
