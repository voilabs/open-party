import type { MetadataRoute } from "next";

/** What "add to home screen" makes: the app in its own window, with the two birds as its icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Open Party", short_name: "Open Party", id: "/", start_url: "/", scope: "/", display: "standalone", background_color: "#0f1113", theme_color: "#0f1113",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
