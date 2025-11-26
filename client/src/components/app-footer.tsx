import Link from "next/link";

export const AppFooter = () => {
  return (
    <footer>
      <nav>
        <div>
          <Link href="#">Terms of Service</Link>
          <Link href="#">Privacy Policy</Link>
          <Link href="#">Prohibited Policies</Link>
          <Link href="#">Become a Partner</Link>
          <Link href="#">Contact Us</Link>
          <Link href="#">FAQ</Link>
          <Link href="#">About Us</Link>
        </div>
      </nav>
      <p>&copy; {new Date().getFullYear()} CLOCKEE. LTD.</p>
    </footer>
  );
};
