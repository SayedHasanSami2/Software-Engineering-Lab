
function StatCard({ title, value, icon: Icon, color }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6">

      <div className="flex justify-between items-center">

        <div>
          <p className="text-slate-500 text-sm">
            {title}
          </p>

          <h2 className="text-3xl font-bold mt-3">
            {value}
          </h2>
        </div>

        <div className={`p-4 rounded-xl ${color}`}>
          <Icon size={25} />
        </div>

      </div>

    </div>
  );
}

export default StatCard;
