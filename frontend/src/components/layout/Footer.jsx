export default function Footer() {
  return (
    <footer className="auth-footer">
      © {new Date().getFullYear()} MailPilot AI · Email content is processed with tenant isolation and prompt-injection safeguards.
    </footer>
  );
}
