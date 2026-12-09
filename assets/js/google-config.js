/* Google Drive settings for "Certificates & achievements" (portal/works.html).
 *
 * Each member's files are saved in THEIR OWN Google Drive, in a folder called
 * "Rubytious — Certificates & Works", with one sub-folder per piece of work.
 *
 * Setup (once, by an administrator) — see the steps Claude gave you, in short:
 * 1. Google Cloud Console → pick the project "rubytious-website" (same as Firebase).
 * 2. APIs & Services → Library → enable "Google Drive API".
 * 3. APIs & Services → OAuth consent screen → External → app name "Rubytious Team Portal",
 *    add the scope .../auth/drive.file, and add each member's Gmail under "Test users"
 *    (or publish the app).
 * 4. APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.
 *    Authorized JavaScript origins: https://conworkco.github.io and http://localhost:8000
 * 5. Paste the Client ID below, save, bump ?v= in the HTML files.
 *
 * The Client ID is not a secret. The app can only see files it created itself (drive.file scope).
 */
export const GOOGLE = {
  clientId: "25385076681-e12ub9paoma49cur9t1vkkvm21l2vtgf.apps.googleusercontent.com"
};
