-- 002_seed_defaults.sql
-- Idempotent initial portfolio content seed for manual Supabase SQL Editor execution

-- 1. Profile (singleton id = 1)
INSERT INTO profile (
  id, brand, brand_primary, brand_accent, initials, name, short_name, role,
  eyebrow, greeting_prefix, greeting_name, headline, summary,
  primary_cta_label, primary_cta_href, secondary_cta_label, secondary_cta_href,
  photo_url, photo_storage_path, qr_code_url, lanyard_tag, badge_number,
  badge_issued_text, badge_hint, hero_stats, phone, email, location, availability,
  resume_url, resume_storage_path, resume_file_name, resume_file_size,
  resume_visible, resume_cta_heading, resume_cta_description, resume_highlights
) VALUES (
  1,
  'Tiruneh G',
  'Tiruneh',
  'G',
  'TG',
  'Tiruneh Getachew',
  'Tiru',
  'Full-Stack Developer',
  'WELCOME TO MY WORLD',
  'Hello, I''m',
  'Tiruneh.',
  'Full-Stack Developer',
  'I build modern, responsive, and user-focused web applications. Passionate about turning ideas into practical digital solutions through clean code, creative thinking, and continuous learning.',
  'Explore My Projects',
  '#projects',
  'Contact Me',
  '#contact',
  '/part4/i1.png',
  '',
  '/qrcode.png',
  'TIRUNEH G • FULL-STACK DEV',
  '#01',
  'Issued 2026 • Full-Stack Dev',
  'Drag, swing or click badge to flip',
  '[
    {"value": "15+", "label": "BUILT PROJECTS", "tone": "light"},
    {"value": "Full-Stack", "label": "SPECIALIZATION", "tone": "peach"},
    {"value": "100%", "label": "DEDICATED", "tone": "coral"}
  ]'::jsonb,
  '+251 923 395 144',
  'tirunehg38@gmail.com',
  '',
  '',
  '',
  '',
  'Tiruneh-Getachew-Resume.pdf',
  '',
  TRUE,
  'Want to inspect the complete CV?',
  'Click Preview Resume to render the full document directly inside this page, or grab a downloadable copy.',
  '[
    {
      "id": "resume-focus",
      "eyebrow": "PRIMARY ROLE",
      "title": "Full-Stack Developer",
      "subtitle": "Responsive UI, REST APIs & Databases",
      "iconKey": "graduation",
      "accent": "coral"
    },
    {
      "id": "resume-specialization",
      "eyebrow": "SPECIALIZATION",
      "title": "Web & Systems Stack",
      "subtitle": "React, Node.js, Express, SQL & MongoDB",
      "iconKey": "layers",
      "accent": "peach"
    },
    {
      "id": "resume-foundations",
      "eyebrow": "FOUNDATIONS",
      "title": "Core CS & Engineering",
      "subtitle": "Java OOP, C++ Data Structures & Architecture",
      "iconKey": "code",
      "accent": "coral"
    }
  ]'::jsonb
) ON CONFLICT (id) DO NOTHING;

-- 2. Site Settings (singleton id = 1)
INSERT INTO site_settings (
  id, site_title, meta_description, og_image_url, footer_text, footer_subtext,
  contact_email, section_visibility, navigation_labels, section_meta
) VALUES (
  1,
  'Tiruneh Getachew | Full-Stack Developer',
  'Tiruneh Getachew — Full-Stack Developer portfolio showcasing modern, responsive, and user-focused web applications.',
  '',
  'Tiruneh Getachew',
  'Tiruneh G. Full-Stack Developer.',
  'tirunehg38@gmail.com',
  '{"hero": true, "skills": true, "projects": true, "journey": true, "resume": true, "contact": true}'::jsonb,
  '[
    {"key": "hero", "label": "Home", "href": "#home"},
    {"key": "skills", "label": "Skills", "href": "#skills"},
    {"key": "projects", "label": "Projects", "href": "#projects"},
    {"key": "journey", "label": "Journey", "href": "#journey"},
    {"key": "resume", "label": "Resume", "href": "#resume"},
    {"key": "contact", "label": "Contact", "href": "#contact"}
  ]'::jsonb,
  '{
    "skills": {
      "eyebrow": "TECH ARSENAL & STACK",
      "title": "Technical",
      "accentTitle": "Skills",
      "description": "Technologies, frameworks, and databases I utilize to engineer reliable full-stack applications and scalable systems.",
      "marqueeLead": "I am currently building with the following Technologies."
    },
    "projects": {
      "eyebrow": "Featured Work",
      "title": "My",
      "accentTitle": "Projects",
      "description": "A showcase of my skills through real-world projects"
    },
    "journey": {
      "eyebrow": "MY JOURNEY",
      "title": "Growth &",
      "accentTitle": "Milestones",
      "description": "From C++ fundamentals and frontend interfaces to backend architecture, AI integration, and real-world full-stack systems."
    },
    "resume": {
      "eyebrow": "CURRICULUM VITAE",
      "title": "My",
      "accentTitle": "Resume",
      "description": "Preview my engineering foundation, full-stack competencies, and project achievements — or download an offline PDF copy."
    },
    "contact": {
      "eyebrow": "GET IN TOUCH",
      "title": "Let''s",
      "accentTitle": "Collaborate",
      "description": "Have an innovative project in mind or want to discuss full-stack engineering? Let''s build something extraordinary together."
    }
  }'::jsonb
) ON CONFLICT (id) DO NOTHING;

-- 3. Default Social Links (inserted only if table is empty)
INSERT INTO social_links (platform, label, handle, url, icon_key, placement, display_order, is_visible)
SELECT * FROM (
  VALUES
    ('github', 'GitHub', '', 'https://github.com', 'github', 'navbar', 1, TRUE),
    ('linkedin', 'LinkedIn', '@tiruneh-getachew', 'https://www.linkedin.com/in/tiruneh-getachew?utm_source=share_via&utm_content=profile&utm_medium=member_android', 'linkedin', 'navbar', 2, TRUE)
) AS seed_links(platform, label, handle, url, icon_key, placement, display_order, is_visible)
WHERE NOT EXISTS (SELECT 1 FROM social_links);

-- 4. Projects & Images
WITH p1 AS (
  INSERT INTO projects (
    slug, title, subtitle, category, categories, featured, published,
    display_order, card_summary, summary, highlights, stack, preview_theme, repo_url, demo_url
  ) VALUES (
    'pulselink',
    'PulseLink',
    'AI-Powered Blood Supply Intelligence & Emergency Coordination',
    'AI & ML',
    ARRAY['AI & ML', 'Full-Stack'],
    TRUE,
    TRUE,
    1,
    'AI-powered Blood Supply Intelligence and Emergency Coordination Platform.',
    'AI-powered Blood Supply Intelligence and Emergency Coordination Platform designed to improve blood availability, donor matching, and emergency response coordination. Features a donor dashboard with 90-day cooldown tracking, eligibility screening, QR donation receipts, and live GPS emergency hospital routing.',
    '["90-Day Cooldown Status ring, Next Appointment management, and Eligibility pre-screening", "Active Emergency Alerts with arrival ETA and live GPS route tracking to nearby hospitals", "Donation History & Receipts with downloadable QR verification certificates", "Full-stack platform combining ML donor matching with React, Node.js, FastAPI, and PostgreSQL"]'::jsonb,
    ARRAY['React', 'Node.js', 'Express.js', 'PostgreSQL', 'FastAPI', 'Machine Learning', 'Tailwind CSS'],
    'campus',
    '',
    ''
  ) ON CONFLICT (slug) DO NOTHING RETURNING id
)
INSERT INTO project_images (project_id, image_url, storage_path, alt_text, caption, display_order, is_cover)
SELECT id, '/imagesForp.f/pulslink.png', '', 'PulseLink donor dashboard showing cooldown ring, next appointment, donation impact, QR receipts, and live GPS route map', 'Donor Overview & Live Emergency GPS Map', 1, TRUE
FROM p1;

INSERT INTO projects (
  slug, title, subtitle, category, categories, featured, published,
  display_order, card_summary, summary, highlights, stack, preview_theme, repo_url, demo_url
) VALUES
(
  'campus-entry-exit',
  'Campus Entry & Exit Management System',
  'Full-Stack Backend & Campus Access Platform',
  'Full-Stack',
  ARRAY['Full-Stack'],
  FALSE, TRUE, 2,
  'Campus Entry & Exit Management System built with React, Tailwind CSS, Node.js, Express, and MySQL.',
  'Campus Entry & Exit Management System developed using React, Tailwind CSS, Node.js, Express.js, and MySQL, applying server-side programming, REST APIs, database integration, authentication, and application logic.',
  '["REST API backend built with Node.js and Express.js", "Relational database integration and persistence with MySQL", "Responsive user interface built with React and Tailwind CSS"]'::jsonb,
  ARRAY['React', 'Tailwind CSS', 'Node.js', 'Express.js', 'MySQL'],
  'campus', '', ''
),
(
  'food-delivery',
  'Food Delivery Application',
  'Interactive React & Tailwind CSS Application',
  'Frontend',
  ARRAY['Frontend'],
  FALSE, TRUE, 3,
  'Dynamic Food Delivery Application built with JavaScript, React, and Tailwind CSS.',
  'Food Delivery Application built while expanding into JavaScript and React, focusing on component-based architecture, state management, and responsive user interfaces.',
  '["Component-based UI architecture built with React", "Interactive state management with modern JavaScript", "Responsive interface styled with Tailwind CSS"]'::jsonb,
  ARRAY['JavaScript', 'React', 'Tailwind CSS'],
  'food', '', ''
),
(
  'calculator-app',
  'Calculator Application',
  'Web Development Foundations Project',
  'Frontend',
  ARRAY['Frontend'],
  FALSE, TRUE, 4,
  'Interactive calculator built using HTML and CSS to strengthen layout and styling fundamentals.',
  'Built my first calculator using HTML and CSS while entering web development, strengthening my understanding of layouts, styling, and user interaction.',
  '["Structured layout and grid styling using semantic HTML and CSS", "Focused on clean visual hierarchy and user interaction fundamentals"]'::jsonb,
  ARRAY['HTML', 'CSS'],
  'calculator', '', ''
),
(
  'bank-management',
  'Bank Management System',
  'C++ Programming & Database Foundations Training Project',
  'Systems & C++',
  ARRAY['Systems & C++'],
  FALSE, TRUE, 5,
  'C++ training project applying data structures, algorithms, and MySQL database fundamentals.',
  'Bank Management System training project built with C++, developing problem-solving skills and applying programming fundamentals, data structures, algorithms, and MySQL database concepts.',
  '["Implemented core programming fundamentals in C++", "Applied data structures and algorithms for structured record handling", "Integrated database fundamentals and MySQL concepts"]'::jsonb,
  ARRAY['C++', 'Data Structures', 'Algorithms', 'MySQL'],
  'bank', '', ''
),
(
  'ecommerce-app',
  'E-commerce Application',
  'CodeAlpha Internship Web Application',
  'Full-Stack',
  ARRAY['Full-Stack', 'Frontend'],
  FALSE, TRUE, 7,
  'E-commerce Web Application developed with HTML, CSS, JavaScript, and MySQL during my CodeAlpha internship.',
  'E-commerce Web Application developed with HTML, CSS, JavaScript, and MySQL as part of my CodeAlpha internship.',
  '["Developed as part of the CodeAlpha internship program", "Frontend storefront built with HTML, CSS, and JavaScript", "Structured relational data integration with MySQL"]'::jsonb,
  ARRAY['HTML', 'CSS', 'JavaScript', 'MySQL'],
  'ecommerce', '', ''
)
ON CONFLICT (slug) DO NOTHING;

WITH p6 AS (
  INSERT INTO projects (
    slug, title, subtitle, category, categories, featured, published,
    display_order, card_summary, summary, highlights, stack, preview_theme, repo_url, demo_url
  ) VALUES (
    'youtube-clone',
    'YouTube Clone',
    'Dark-Mode Video Streaming & Discovery Web App',
    'Frontend',
    ARRAY['Frontend'],
    FALSE, TRUE, 6,
    'Responsive dark-themed video streaming interface modeled after YouTube.',
    'Responsive dark-themed video streaming interface modeled after YouTube. Features a category-driven navigation sidebar (Gaming, Sports, Entertainment, Technology, Music, Blogs, News), subscriptions list, top search bar, and a 4-column video discovery grid.',
    '["Collapsible navigation sidebar with multi-category video feeds and Subscriptions", "Header search bar, video creation shortcut, and notification controls", "Responsive video grid displaying thumbnails, duration badges, channel avatars, and view counts"]'::jsonb,
    ARRAY['React', 'Tailwind CSS', 'JavaScript'],
    'campus', '', ''
  ) ON CONFLICT (slug) DO NOTHING RETURNING id
)
INSERT INTO project_images (project_id, image_url, storage_path, alt_text, caption, display_order, is_cover)
SELECT id, '/imagesForp.f/youtubeclone.png', '', 'YouTube Clone dark-theme home feed with sidebar categories, search bar, and 4-column video grid', 'Home Feed & Category Navigation', 1, TRUE
FROM p6;

WITH p8 AS (
  INSERT INTO projects (
    slug, title, subtitle, category, categories, featured, published,
    display_order, card_summary, summary, highlights, stack, preview_theme, repo_url, demo_url
  ) VALUES (
    'chatq',
    'Chat Application',
    'ChatQ — Real-Time Chat & Q&A Community Platform',
    'Full-Stack',
    ARRAY['Full-Stack'],
    FALSE, TRUE, 8,
    'Full-stack real-time messaging and collaborative Q&A community platform.',
    'Full-stack real-time messaging and collaborative Q&A community platform. Combines instant channel chat, online user presence, quick Q&A feeds (Recent, Popular, Unanswered), community rooms, live platform stats, and email or Google authentication.',
    '["Real-time chat workspace with conversation threads and live online users panel", "Quick Q&A feed with Recent, Popular, and Unanswered question filtering", "Dedicated authentication experience supporting email/password and Google Sign-In", "Community rooms and live platform analytics (Active Users, Questions, Answers)"]'::jsonb,
    ARRAY['React', 'Tailwind CSS', 'Node.js', 'Express.js', 'PostgreSQL'],
    'campus', '', ''
  ) ON CONFLICT (slug) DO NOTHING RETURNING id
)
INSERT INTO project_images (project_id, image_url, storage_path, alt_text, caption, display_order, is_cover)
SELECT id, img.url, '', img.alt_text, img.caption, img.display_order, img.is_cover
FROM p8
CROSS JOIN (
  VALUES
    ('/imagesForp.f/chatapp2.png', 'ChatQ dark-mode chat workspace with active conversation, online users list, Quick Q&A panel, and platform stats', 'Dark Mode Real-Time Chat & Q&A Workspace', 1, TRUE),
    ('/imagesForp.f/chatapp.png', 'ChatQ login page with split welcome panel and email/password plus Google Sign-In form', 'Authentication & Google Sign-In Screen', 2, FALSE)
) AS img(url, alt_text, caption, display_order, is_cover);

-- 5. Skills
INSERT INTO skills (slug, name, icon_key, category, skill_type, proficiency, accent, display_order, is_visible) VALUES
  ('html', 'HTML5', 'html', 'Frontend', 'marquee', 85, 'peach', 1, TRUE),
  ('css', 'CSS3', 'css', 'Frontend', 'marquee', 85, 'peach', 2, TRUE),
  ('javascript', 'JavaScript', 'javascript', 'Frontend', 'marquee', 82, 'coral', 3, TRUE),
  ('react', 'React', 'react', 'Frontend', 'marquee', 82, 'coral', 4, TRUE),
  ('tailwindcss', 'Tailwind CSS', 'tailwindcss', 'Frontend', 'marquee', 83, 'emerald', 5, TRUE),
  ('bootstrap', 'Bootstrap', 'bootstrap', 'Frontend', 'marquee', 80, 'emerald', 6, TRUE),
  ('nodejs', 'Node.js', 'nodejs', 'Backend', 'marquee', 79, 'coral', 7, TRUE),
  ('express', 'Express.js', 'express', 'Backend', 'marquee', 80, 'peach', 8, TRUE),
  ('mysql', 'MySQL', 'mysql', 'Database', 'marquee', 77, 'emerald', 9, TRUE),
  ('postgresql', 'PostgreSQL', 'postgresql', 'Database', 'marquee', 77, 'emerald', 10, TRUE),
  ('mongodb', 'MongoDB', 'mongodb', 'Database', 'marquee', 75, 'peach', 11, TRUE),
  ('java', 'Java', 'java', 'Systems', 'marquee', 72, 'emerald', 12, TRUE),
  ('cpp', 'C++', 'cpp', 'Systems', 'marquee', 70, 'coral', 13, TRUE),
  ('comp-frontend-core', 'HTML5, CSS3 & Responsive UI', 'html', 'Frontend', 'competency', 85, 'peach', 14, TRUE),
  ('comp-react-js', 'React & Modern JavaScript', 'react', 'Frontend', 'competency', 82, 'coral', 15, TRUE),
  ('comp-css-frameworks', 'Tailwind CSS & Bootstrap', 'tailwindcss', 'Frontend', 'competency', 83, 'emerald', 16, TRUE),
  ('comp-node-express', 'Node.js & Express.js APIs', 'nodejs', 'Backend', 'competency', 79, 'coral', 17, TRUE),
  ('comp-sql', 'MySQL & PostgreSQL', 'postgresql', 'Database', 'competency', 77, 'emerald', 18, TRUE),
  ('comp-mongodb', 'MongoDB & NoSQL Modeling', 'mongodb', 'Database', 'competency', 75, 'peach', 19, TRUE),
  ('comp-java', 'Java Programming & OOP', 'java', 'Systems', 'competency', 72, 'emerald', 20, TRUE),
  ('comp-cpp', 'C++ & Data Structures', 'cpp', 'Systems', 'competency', 70, 'coral', 21, TRUE),
  ('comp-fullstack', 'Full-Stack Architecture', 'express', 'Backend', 'competency', 80, 'peach', 22, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 6. Journey Milestones
INSERT INTO journey (
  slug, milestone_label, status, date_label, icon_key, tone,
  eyebrow, title, paragraphs, projects, technologies, display_order, is_visible
) VALUES
(
  'foundations', 'Milestone 01', 'COMPLETED', '', 'code', 'slate', 'Foundation',
  'Programming & Computer Science Foundations',
  '["Started with C++, developing problem-solving skills and understanding programming fundamentals, data structures, algorithms, and database concepts."]'::jsonb,
  '["Bank Management System (Training Project)"]'::jsonb,
  ARRAY['C++', 'Data Structures', 'Algorithms', 'Database Fundamentals', 'MySQL'],
  1, TRUE
),
(
  'entering-web', 'Milestone 02', 'COMPLETED', '', 'layout', 'coral', 'Frontend Development',
  'Entering Web Development',
  '["Moved into web development, learning how to transform ideas into interactive interfaces. Built my first calculator using HTML and CSS, strengthening my understanding of layouts, styling, and user interaction."]'::jsonb,
  '["Calculator Application", "Weather Application"]'::jsonb,
  ARRAY['HTML', 'CSS', 'Bootstrap', 'Tailwind CSS', 'JavaScript'],
  2, TRUE
),
(
  'interactive-apps', 'Milestone 03', 'COMPLETED', '', 'layers', 'indigo', 'Frontend Engineering',
  'Building Interactive Applications',
  '["Expanded into JavaScript and React, developing more dynamic applications and learning component-based architecture, state management, and responsive interfaces."]'::jsonb,
  '["Food Delivery Application", "E-commerce Web Application — developed with HTML, CSS, JavaScript, and MySQL as part of my CodeAlpha internship."]'::jsonb,
  ARRAY['JavaScript', 'React', 'Tailwind CSS', 'MySQL'],
  3, TRUE
),
(
  'backend-engineering', 'Milestone 04', 'COMPLETED', '', 'server', 'emerald', 'Backend Development',
  'Expanding into Backend Engineering',
  '["Went beyond frontend development to understand how applications work behind the scenes. Explored server-side programming, REST APIs, database integration, authentication, and application logic."]'::jsonb,
  '["Campus Entry & Exit Management System — developed using React, Tailwind CSS, Node.js, Express.js, and MySQL.", "Real-Time Chat Application"]'::jsonb,
  ARRAY['Node.js', 'Express.js', 'MySQL', 'PostgreSQL'],
  4, TRUE
),
(
  'exploring-ai', 'Milestone 05', 'COMPLETED', '', 'brain', 'amber', 'REST APIs • AI & Machine Learning',
  'Exploring Artificial Intelligence',
  '["Expanded my interests into Machine Learning, exploring how data-driven models can identify patterns, generate predictions, and support intelligent software applications.", "Started exploring Node.js with Python-based backend development and FastAPI to integrate intelligent capabilities into applications."]'::jsonb,
  '[]'::jsonb,
  ARRAY['Node.js', 'Python', 'Machine Learning', 'FastAPI', 'PostgreSQL'],
  5, TRUE
),
(
  'pulselink-solutions', 'Milestone 06', 'CURRENT FOCUS', '', 'pulse', 'rose', 'Current Focus',
  'Building Intelligent Real-World Solutions',
  '["Developed PulseLink, an AI-powered Blood Supply Intelligence and Emergency Coordination Platform designed to improve blood availability, donor matching, and emergency response coordination.", "Combined full-stack development with machine learning and API integration to solve a real-world healthcare coordination problem."]'::jsonb,
  '["PulseLink — Completed Full-Stack & AI Platform"]'::jsonb,
  ARRAY['React', 'Tailwind CSS', 'Node.js', 'Express.js', 'PostgreSQL', 'FastAPI', 'Machine Learning'],
  6, TRUE
)
ON CONFLICT (slug) DO NOTHING;
