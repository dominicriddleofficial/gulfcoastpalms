import { Navigate } from "react-router-dom";

// Discard old authorization parameters without exchanging a code or forwarding it.
export default function JobberOAuthCallback() {
  return <Navigate to="/platform/settings" replace />;
}
