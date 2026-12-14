import { Component } from 'react'
import { ErrorScreen } from './ErrorScreen'

/** Shows ErrorScreen in place of a page that fails to draw, keeping the header. Moving to another address (`resetKey`) tries again. */
export class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(previous) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  render() {
    return this.state.failed ? <ErrorScreen /> : this.props.children
  }
}
