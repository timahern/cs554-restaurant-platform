interface DashboardPlaceholderProps {
    title: string;
  }
  
  export default function DashboardPlaceholder({
    title,
  }: DashboardPlaceholderProps) {
    return (
      <div className="dashboard-page">
        <header className="dashboard-page-header">
          <h1>{title}</h1>
        </header>
  
        <div className="dashboard-card dashboard-empty">
          <h2>Coming Soon</h2>
          <p>This section is currently under development.</p>
        </div>
      </div>
    );
  }