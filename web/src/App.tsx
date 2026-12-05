import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Layout } from "./components/Layout";
import Home from "./pages/Home";
import Placeholder from "./pages/Placeholder";

// The home page ships with the shell. Every other page loads when it's first opened, so a phone that
// scans the QR code only downloads what it shows (the chain library, for instance, only for the demo pages).
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default });

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/how-it-works", lazy: page(() => import("./pages/HowItWorks")) },
      { path: "/demo", lazy: page(() => import("./pages/Demo")) },
      { path: "/borrow", lazy: page(() => import("./pages/Borrow")) },
      { path: "/dashboard", lazy: page(() => import("./pages/Dashboard")) },
      { path: "/register", lazy: page(() => import("./pages/Register")) },
      { path: "/pricing", lazy: page(() => import("./pages/Pricing")) },
      { path: "/trust", lazy: page(() => import("./pages/Trust")) },
      { path: "/investors", lazy: page(() => import("./pages/Investors")) },
      { path: "/verify-deck", lazy: page(() => import("./pages/VerifyDeck")) },
      { path: "/team", lazy: page(() => import("./pages/Team")) },
      { path: "*", element: <Placeholder eyebrow="Not found" title="This page doesn't exist" summary="Try the home page instead." /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
