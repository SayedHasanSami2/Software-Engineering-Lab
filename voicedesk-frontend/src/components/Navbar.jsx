
import { Link } from "react-router-dom";
import { Mic } from "lucide-react";

function Navbar() {
  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">

        <Link to="/" className="flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-lg">
            <Mic className="text-white" size={23} />
          </div>

          <span className="text-xl font-bold text-slate-900">
            VoiceDesk <span className="text-blue-600">BD</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          <a href="/#home" className="text-slate-600 hover:text-blue-600">
            Home
          </a>

          <a href="/#features" className="text-slate-600 hover:text-blue-600">
            Features
          </a>

          <a href="/#about" className="text-slate-600 hover:text-blue-600">
            About
          </a>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="text-slate-700 font-medium hover:text-blue-600"
          >
            Login
          </Link>

          <Link
            to="/register"
            className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700"
          >
            Register
          </Link>
        </div>

      </div>
    </nav>
  );
}

export default Navbar;
