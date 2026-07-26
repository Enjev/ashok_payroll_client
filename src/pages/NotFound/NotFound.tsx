import React from "react";
import { Link } from "react-router-dom";
import "./NotFound.css";
import notFoundIllustration from "../../assets/logo/Group 579.png";
import { usePageTitle } from "../../hooks/usePageTitle";

const NotFound: React.FC = () => {
  usePageTitle("Page Not Found");
  return (
    <main className="not-found-page">
      <div className="not-found-layout">
        <div className="not-found-copy">
          <p className="not-found-eyebrow">Oops! Lost in space</p>
          <h1 className="not-found-heading">Page not found</h1>
          <p className="not-found-text">
            The page you&apos;re trying to reach doesn&apos;t exist or has been moved.
            Use the button below to head back to safety.
          </p>

          <div className="not-found-actions">
            <Link to="/" className="not-found-button">
              Back to Home
            </Link>
          </div>
        </div>
        <img
          src={notFoundIllustration}
          alt="404 illustration"
          className="not-found-illustration"
          loading="lazy"
        />
      </div>
    </main>
  );
};

export default NotFound;
