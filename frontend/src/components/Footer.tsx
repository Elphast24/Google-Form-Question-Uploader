import React from 'react';
import { ExternalLink } from 'lucide-react';
import logo from '@/assets/logo-orange-vector.png';

// lucide-react v1 no longer ships brand marks, so the GitHub mark is inline.
const GitHubMark: React.FC<{ size?: number; className?: string }> = ({ size = 18, className }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="currentColor"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.09 3.29 9.4 7.86 10.93.58.11.79-.25.79-.56 0-.27-.01-1.16-.02-2.1-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.18-1.49 3.14-1.18 3.14-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
  </svg>
);

const Footer: React.FC = () => {
  return (
    <footer className="footer-maritime">
      <div className="footer-container">
        <div className="footer-brand">
          <div className="logo-medallion logo-medallion--dark">
            <img src={logo} alt="App logo" width="32" height="32" />
            {/* <CloudArrowsSVG size={32} animate={false} /> */}
          </div>
          <p className="footer-tagline">
            Transforming documents into intelligent forms with AI.
          </p>
          <div className="footer-social">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="social-circle"
              aria-label="GitHub"
            >
              <GitHubMark size={18} />
            </a>
            <a
              href="https://docs.google.com/forms"
              target="_blank"
              rel="noopener noreferrer"
              className="social-circle"
              aria-label="Google Forms"
            >
              <ExternalLink size={18} />
            </a>
          </div>
        </div>

        <div className="footer-links-group">
          <h4>Helpful Links</h4>
          <span className="link-rule" />
          <div className="footer-links">
            <a href="/" className="footer-link">Home</a>
            <a href="/preview" className="footer-link">Preview</a>
            <a href="/my-forms" className="footer-link">My Forms</a>
            <a href="/drafts" className="footer-link">Drafts</a>
          </div>
        </div>

        <div className="footer-contact">
          <h4>Contact info</h4>
          <span className="link-rule" />
          <p>
            <GitHubMark size={16} className="ico-coral" />
            support@aiforms.com
          </p>
          <p className="contact-phone">
            760-438-7361
          </p>
        </div>
      </div>
      <div className="footer-copy">
        © {new Date().getFullYear()} AI Form Generator. All Rights Reserved.
      </div>
    </footer>
  );
};

Footer.displayName = 'Footer';

export default Footer;
