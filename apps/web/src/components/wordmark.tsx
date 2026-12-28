import { Link } from "react-router";

export function Wordmark() {
  return (
    <Link to="/" className="font-display text-xl sm:text-2xl">
      Procrasti<span className="bg-ink px-1 text-mint">Nation</span>
    </Link>
  );
}
