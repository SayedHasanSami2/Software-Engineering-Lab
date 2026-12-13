
function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-300 px-6 py-10">

      <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-8">

        <div>
          <h2 className="text-white text-xl font-bold">
            VoiceDesk BD
          </h2>

          <p className="mt-3 text-sm leading-6">
            A smarter way to report civic problems
            and improve public service delivery.
          </p>
        </div>

        <div>
          <h3 className="text-white font-semibold mb-3">
            Quick Links
          </h3>

          <ul className="space-y-2 text-sm">
            <li>Home</li>
            <li>Features</li>
            <li>Login</li>
            <li>Register</li>
          </ul>
        </div>

        <div>
          <h3 className="text-white font-semibold mb-3">
            About Project
          </h3>

          <p className="text-sm">
            VoiceDesk BD – AI-powered civic complaint
            management platform.
          </p>
        </div>

      </div>

      <div className="border-t border-slate-800 mt-8 pt-6 text-center text-sm">
        © 2026 VoiceDesk BD. All rights reserved.
      </div>

    </footer>
  );
}

export default Footer;
