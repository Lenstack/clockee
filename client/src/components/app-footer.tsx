export const AppFooter = () => {
  return (
    <footer>
      <nav className="bg-background/50 fixed z-20 w-full border-b backdrop-blur-3xl">
        <div className="mx-auto max-w-6xl px-6 py-4 transition-all duration-300">
          <a href="#">Terms of Service</a>
          <a href="#">Privacy Policy</a>
          <a href="#">Prohibited Policies</a>
          <a href="#">Become a Partner</a>
          <a href="#">Contact Us</a>
          <a href="#">FAQ</a>
          <a href="#">About Us</a>
        </div>
      </nav>
      <p>&copy; {new Date().getFullYear()} CLOCKEE. LTD.</p>
    </footer>
  );
};
