import { NavLink } from "react-router-dom";

import "./Navbar.css";

export default function Navbar() {

    return (
        <nav className="navbar">
            <div className="nav-logo">Item Game</div>
            <ul className="nav-links">
                <li>
                    <NavLink to="/">Home</NavLink>
                </li>
                <li>
                    <NavLink to="/create-character">Create Character</NavLink>
                </li>
                <li>
                    <NavLink to="/select-character">Select Character</NavLink>
                </li>
            </ul>
        </nav>
    );

}