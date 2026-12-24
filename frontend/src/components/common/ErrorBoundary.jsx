import { Component } from "react";

/** Catches render errors so one broken view never blanks the whole app. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("UI error:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page" style={{ maxWidth: 640 }}>
        <div className="card card-body stack">
          <h2>Something went wrong on this page</h2>
          <p className="muted">{this.state.error.message}</p>
          <div className="row">
            <button className="btn btn-primary" onClick={() => this.setState({ error: null })}>Try again</button>
            <button className="btn" onClick={() => window.location.assign("/dashboard")}>Go to dashboard</button>
          </div>
        </div>
      </div>
    );
  }
}
