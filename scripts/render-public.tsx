import { renderToString } from "react-dom/server";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { PublicSite, loadPublicPage } from "../src/routes/PublicSite";

export async function renderPublicPage(path: string) {
  await loadPublicPage(path);
  return renderToString(
    <HelmetProvider>
      <MemoryRouter initialEntries={[path]}><PublicSite /></MemoryRouter>
    </HelmetProvider>,
  );
}
