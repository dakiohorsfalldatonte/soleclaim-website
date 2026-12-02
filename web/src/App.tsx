import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Layout } from "./components/Layout";
import Home from "./pages/Home";
import Demo from "./pages/Demo";
import HowItWorks from "./pages/HowItWorks";
import Pricing from "./pages/Pricing";
import Register from "./pages/Register";
import Trust from "./pages/Trust";
import Investors from "./pages/Investors";
import VerifyDeck from "./pages/VerifyDeck";
import Team from "./pages/Team";
import Placeholder from "./pages/Placeholder";

const soon = (eyebrow: string, title: string, summary: string) => <Placeholder eyebrow={eyebrow} title={title} summary={summary} />;

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/how-it-works", element: <HowItWorks /> },
      { path: "/demo", element: <Demo /> },
      { path: "/register", element: <Register /> },
      { path: "/pricing", element: <Pricing /> },
      { path: "/trust", element: <Trust /> },
      { path: "/investors", element: <Investors /> },
      { path: "/verify-deck", element: <VerifyDeck /> },
      { path: "/team", element: <Team /> },
      { path: "*", element: soon("Not found", "This page doesn't exist", "Try the home page instead.") },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
