import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { Layout } from "@/components/Layout";
import { NewNote } from "@/pages/NewNote";
import { NotFound } from "@/pages/NotFound";
import { VisitDetail } from "@/pages/VisitDetail";
import { Visits } from "@/pages/Visits";

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <NewNote /> },
      { path: "/visits", element: <Visits /> },
      { path: "/visits/:id", element: <VisitDetail /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
