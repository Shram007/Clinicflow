import { Link } from "react-router";

export function NotFound() {
  return (
    <>
      <h1 className="text-3xl font-bold">This page doesn't exist</h1>
      <Link to="/" className="mt-4 inline-block py-2 text-primary underline underline-offset-4">
        Make a note instead
      </Link>
    </>
  );
}
