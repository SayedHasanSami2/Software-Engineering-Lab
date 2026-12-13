
import { NavLink, Link } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  User,
  LogOut,
  Mic
} from "lucide-react";

function DashboardSidebar() {

  const links = [
    {
      name: "Overview",
      path: "/citizen-dashboard",
      icon: LayoutDashboard
    },
    {
      name: "My Complaints",
      path: "/my-complaints",
      icon: FileText
    },
    {
      name: "Submit Complaint",
      path: "/submit-complaint",
      icon: PlusCircle
    },
    {
      name: "My Profile",
      path: "/profile",
      icon: User
    }
  ];

  return (
    <aside className="w-64 bg-slate-950 text-white min-h-screen p-6 hidden md:block">

      <Link to="/" className="flex items-center gap-2 mb-12">
        <Mic className="text-blue-400" size={28} />

        <span className="text-xl font-bold">
          VoiceDesk BD
        </span>
      </Link>

      <p className="text-xs uppercase text-slate-500 mb-5">
        Citizen Menu
      </p>

      <nav className="space-y-2">

        {links.map((link) => {
          const Icon = link.icon;

          return (
            <NavLink
              key={link.path}
              to={link.path}
              className={({ isActive }) =>
                `flex items-center gap-3 p-3 rounded-xl transition ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`
              }
            >
              <Icon size={20} />
              {link.name}
            </NavLink>
          );
        })}

      </nav>

      <Link
        to="/login"
        className="flex items-center gap-3 text-slate-400 mt-20 p-3 hover:text-white"
      >
        <LogOut size={20} />
        Logout
      </Link>

    </aside>
  );
}

export default DashboardSidebar;

