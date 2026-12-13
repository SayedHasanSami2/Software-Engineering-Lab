
import { useState } from "react";
import {
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  Plus,
  Bell,
  User
} from "lucide-react";

import DashboardSidebar from "./DashboardSidebar.jsx";
import StatCard from "./StatCard.jsx";

function CitizenDashboard() {

  const [complaints] = useState([
    {
      id: "VD-1001",
      title: "Damaged Road",
      category: "Road",
      date: "12 Dec 2026",
      status: "In Progress"
    },
    {
      id: "VD-1002",
      title: "Water Supply Problem",
      category: "Water",
      date: "10 Dec 2026",
      status: "Resolved"
    },
    {
      id: "VD-1003",
      title: "Blocked Drainage",
      category: "Drainage",
      date: "08 Dec 2026",
      status: "Pending"
    }
  ]);

  const stats = [
    {
      title: "Total Complaints",
      value: "05",
      icon: FileText,
      color: "bg-blue-100 text-blue-600"
    },
    {
      title: "Pending",
      value: "01",
      icon: Clock,
      color: "bg-amber-100 text-amber-600"
    },
    {
      title: "In Progress",
      value: "02",
      icon: AlertCircle,
      color: "bg-purple-100 text-purple-600"
    },
    {
      title: "Resolved",
      value: "02",
      icon: CheckCircle,
      color: "bg-green-100 text-green-600"
    }
  ];

  const statusColor = {
    "Pending": "bg-amber-100 text-amber-700",
    "In Progress": "bg-blue-100 text-blue-700",
    "Resolved": "bg-green-100 text-green-700"
  };

  return (
    <div className="min-h-screen flex bg-slate-50">

      <DashboardSidebar />

      <main className="flex-1 min-w-0 p-5 md:p-10">

        {/* Header */}
        <header className="flex justify-between items-center mb-10">

          <div>
            <h1 className="text-2xl md:text-3xl font-bold">
              Citizen Dashboard
            </h1>

            <p className="text-slate-500 mt-2">
              Welcome back! Here's your complaint overview.
            </p>
          </div>

          <div className="flex items-center gap-4">

            <button className="bg-white p-3 rounded-full border">
              <Bell size={20} />
            </button>

            <div className="bg-blue-100 p-3 rounded-full">
              <User className="text-blue-600" />
            </div>

          </div>

        </header>

        {/* Statistics */}
        <section className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">

          {stats.map((stat) => (
            <StatCard
              key={stat.title}
              title={stat.title}
              value={stat.value}
              icon={stat.icon}
              color={stat.color}
            />
          ))}

        </section>

        {/* Submit Complaint */}
        <section className="bg-blue-700 text-white rounded-2xl p-7 mt-9 flex flex-col md:flex-row justify-between items-start md:items-center gap-5">

          <div>
            <h2 className="text-xl font-bold">
              Have a civic problem?
            </h2>

            <p className="text-blue-100 mt-2">
              Submit your complaint and help improve your community.
            </p>
          </div>

          <button className="bg-white text-blue-700 px-6 py-3 rounded-xl font-semibold flex items-center gap-2">
            <Plus size={20} />
            Submit Complaint
          </button>

        </section>

        {/* Complaints Table */}
        <section className="bg-white rounded-2xl border border-slate-200 mt-9 overflow-hidden">

          <div className="p-6 border-b">
            <h2 className="text-xl font-bold">
              Recent Complaints
            </h2>

            <p className="text-slate-500 text-sm mt-1">
              Overview of your recent submissions.
            </p>
          </div>

          <div className="overflow-x-auto">

            <table className="w-full text-left">

              <thead className="bg-slate-50 text-slate-500 text-sm">
                <tr>
                  <th className="p-5">Complaint ID</th>
                  <th className="p-5">Title</th>
                  <th className="p-5">Category</th>
                  <th className="p-5">Date</th>
                  <th className="p-5">Status</th>
                </tr>
              </thead>

              <tbody>

                {complaints.map((complaint) => (
                  <tr
                    key={complaint.id}
                    className="border-t border-slate-100"
                  >

                    <td className="p-5 font-medium">
                      {complaint.id}
                    </td>

                    <td className="p-5">
                      {complaint.title}
                    </td>

                    <td className="p-5 text-slate-500">
                      {complaint.category}
                    </td>

                    <td className="p-5 text-slate-500 whitespace-nowrap">
                      {complaint.date}
                    </td>

                    <td className="p-5">
                      <span className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${statusColor[complaint.status]}`}>
                        {complaint.status}
                      </span>
                    </td>

                  </tr>
                ))}

              </tbody>

            </table>

          </div>

        </section>

      </main>

    </div>
  );
}

export default CitizenDashboard;
