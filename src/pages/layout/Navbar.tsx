import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowUpRight, Menu, X } from "lucide-react";
import "../../styles/brand-navigation.css";

const menuData = [
  { label: "AI Solutions", path: "/ai-solutions" },
  { label: "Services", path: "/services" },
  { label: "Case Studies", path: "/case-studies" },
  { label: "About Us", path: "/about-us" },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = () => setMobileOpen(false);

  return (
    <header className="dm-nav-header">
      <nav className="dm-nav" aria-label="Main navigation" onKeyDown={(event) => { if (event.key === "Escape") closeMenu(); }}>
        <Link to="/" aria-label="DevOps Minders home" className="dm-nav-logo" onClick={closeMenu}>
          <img src="/logo.webp" alt="DevOps Minders" width="200" height="87" fetchPriority="high" />
        </Link>

        <div className="dm-desktop-nav">
          {menuData.map(({ path, label }) => (
            <NavLink key={path} to={path} className={({ isActive }) => isActive ? "dm-nav-link dm-nav-active" : "dm-nav-link"}>{label}</NavLink>
          ))}
          <NavLink to="/contact" className="dm-nav-cta">Contact us <ArrowUpRight size={16} aria-hidden="true" /></NavLink>
        </div>

        <button className="dm-menu-button" type="button" onClick={() => setMobileOpen((open) => !open)} aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} aria-controls="dm-mobile-nav">
          {mobileOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
        </button>
        <div id="dm-mobile-nav" className="dm-mobile-nav" hidden={!mobileOpen}>
          {menuData.map(({ path, label }) => (
            <NavLink key={path} to={path} onClick={closeMenu} className={({ isActive }) => isActive ? "dm-nav-link dm-nav-active" : "dm-nav-link"}>{label}</NavLink>
          ))}
          <NavLink to="/contact" onClick={closeMenu} className="dm-nav-cta">Contact us <ArrowUpRight size={16} aria-hidden="true" /></NavLink>
        </div>
      </nav>
    </header>
  );
}
