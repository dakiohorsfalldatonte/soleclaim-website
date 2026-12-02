import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Layout } from "./components/Layout";
import Home from "./pages/Home";
import Placeholder from "./pages/Placeholder";

const soon = (eyebrow: string, title: string, summary: string) => <Placeholder eyebrow={eyebrow} title={title} summary={summary} />;

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/how-it-works", element: soon("How the check works", "The method, in full", "The exact inputs, the keyed hash, what goes on-chain, what never leaves the lender, and who sees what.") },
      { path: "/demo", element: soon("Live demo", "Watch a double pledge get blocked", "Four fictional companies, four real Sepolia transactions, about a minute.") },
      { path: "/register", element: soon("Public register", "Every pledge, readable by anyone", "Every sealed pledge, blocked attempt and release, read straight from the chain.") },
      { path: "/pricing", element: soon("Pricing", "Open prices, unlimited registrations", "Lender plans from free to Enterprise, pay-per-check, and plans for auditors, loan buyers and bond issuers.") },
      { path: "/trust", element: soon("Trust & security", "What we do, and what we don't", "Privacy, honest limits, and why the contract can't be changed, not even by us.") },
      { path: "/investors", element: soon("Investors", "Raising £2.5m seed", "Use of funds, milestones, competition and the team.") },
      { path: "/verify-deck", element: soon("Verify our deck", "This pitch was sealed on-chain too", "Drop in our pitch PDF and check its hash against our Sepolia submission.") },
      { path: "*", element: soon("Not found", "This page doesn't exist", "Try the home page instead.") },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
