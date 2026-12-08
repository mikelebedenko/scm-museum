import { Logo } from "./components/Logo"
import { StoreProvider } from "./store"
import { Toasts } from "./ui"
import Search from "./pages/Search"
import { Showcase } from "@scm/platform/components/Showcase"

function Shell() {
  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <Logo />
          <span className="brand-text">
            <span className="brand-name">SCM.Museum</span>
            <span className="brand-sub">Кабінет дослідника</span>
          </span>
        </div>
      </header>
      <main className="page">
        {location.hash === "#/tokens" ? <Showcase product="SCM.Museum" /> : <Search />}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
      <Toasts />
    </StoreProvider>
  )
}
