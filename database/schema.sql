-- ============================================================================
-- SiteSnap - Azure SQL Database Schema & Seed Data
-- Module: COM682 Cloud Native Development - Coursework 2 (Ulster University)
-- Normalized to Third Normal Form (3NF) matching CW1 design.
-- ============================================================================

-- Drop existing tables in reverse FK dependency order (safe re-run)
IF OBJECT_ID('dbo.MEDIA_ASSETS', 'U') IS NOT NULL DROP TABLE dbo.MEDIA_ASSETS;
IF OBJECT_ID('dbo.PROJECTS', 'U') IS NOT NULL DROP TABLE dbo.PROJECTS;
IF OBJECT_ID('dbo.USERS', 'U') IS NOT NULL DROP TABLE dbo.USERS;
GO

-- ----------------------------------------------------------------------------
-- 1. USERS Table
-- Stores site engineers, project managers, and stakeholders.
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.USERS (
    UserID      INT IDENTITY(1,1)   NOT NULL,
    FullName    NVARCHAR(100)       NOT NULL,
    Email       NVARCHAR(150)       NOT NULL,
    Role        NVARCHAR(50)        NOT NULL,
    CONSTRAINT PK_USERS PRIMARY KEY CLUSTERED (UserID),
    CONSTRAINT UQ_USERS_Email UNIQUE (Email),
    CONSTRAINT CK_USERS_Role CHECK (
        Role IN ('Project Manager', 'Site Engineer', 'Supervisor', 'Contractor', 'Safety Officer', 'Client Viewer', 'Admin')
    )
);
GO

-- ----------------------------------------------------------------------------
-- 2. PROJECTS Table
-- Stores construction projects; ManagerID references USERS(UserID).
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.PROJECTS (
    ProjectID       INT IDENTITY(1,1)   NOT NULL,
    ProjectName     NVARCHAR(150)       NOT NULL,
    Location        NVARCHAR(150)       NOT NULL,
    ProjectStatus   NVARCHAR(30)        NOT NULL CONSTRAINT DF_PROJECTS_Status DEFAULT ('Active'),
    ManagerID       INT                 NOT NULL,
    CONSTRAINT PK_PROJECTS PRIMARY KEY CLUSTERED (ProjectID),
    CONSTRAINT FK_PROJECTS_Manager FOREIGN KEY (ManagerID)
        REFERENCES dbo.USERS(UserID),
    CONSTRAINT CK_PROJECTS_Status CHECK (
        ProjectStatus IN ('Planning', 'Active', 'On Hold', 'Completed')
    )
);
GO

-- ----------------------------------------------------------------------------
-- 3. MEDIA_ASSETS Table
-- Stores metadata for photos & videos uploaded to Azure Blob Storage.
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.MEDIA_ASSETS (
    MediaID     INT IDENTITY(1,1)   NOT NULL,
    UserID      INT                 NOT NULL,
    ProjectID   INT                 NOT NULL,
    FileName    NVARCHAR(255)       NOT NULL,
    MediaType   NVARCHAR(20)        NOT NULL,
    BlobURL     NVARCHAR(500)       NOT NULL,
    UploadDate  DATETIME2           NOT NULL CONSTRAINT DF_MEDIA_UploadDate DEFAULT (SYSUTCDATETIME()),
    Category    NVARCHAR(60)        NOT NULL,
    Notes       NVARCHAR(500)       NULL,
    CONSTRAINT PK_MEDIA_ASSETS PRIMARY KEY CLUSTERED (MediaID),
    CONSTRAINT FK_MEDIA_User FOREIGN KEY (UserID)
        REFERENCES dbo.USERS(UserID),
    CONSTRAINT FK_MEDIA_Project FOREIGN KEY (ProjectID)
        REFERENCES dbo.PROJECTS(ProjectID) ON DELETE CASCADE,
    CONSTRAINT CK_MEDIA_Type CHECK (MediaType IN ('image', 'video')),
    CONSTRAINT CK_MEDIA_Category CHECK (
        Category IN ('Foundation', 'Structural', 'Electrical', 'Safety', 'Roofing', 'Finishing', 'Drone Inspection')
    )
);
GO

-- Helpful indexes for filtering & gallery queries
CREATE NONCLUSTERED INDEX IX_MEDIA_ProjectID ON dbo.MEDIA_ASSETS(ProjectID);
CREATE NONCLUSTERED INDEX IX_MEDIA_Category  ON dbo.MEDIA_ASSETS(Category);
CREATE NONCLUSTERED INDEX IX_MEDIA_UploadDate ON dbo.MEDIA_ASSETS(UploadDate DESC);
GO

-- ============================================================================
-- Seed Data
-- ============================================================================

INSERT INTO dbo.USERS (FullName, Email, Role) VALUES
('Sarah Mitchell', 'sarah.mitchell@sitesnap.example', 'Project Manager'),
('Daniel O''Connor', 'daniel.oconnor@sitesnap.example', 'Site Engineer'),
('Priya Patel', 'priya.patel@sitesnap.example', 'Safety Officer'),
('James Campbell', 'james.campbell@sitesnap.example', 'Project Manager');
GO

INSERT INTO dbo.PROJECTS (ProjectName, Location, ProjectStatus, ManagerID) VALUES
('Riverside Commercial Complex', 'Belfast Harbour, BT3', 'Active', 1),
('Greenfield Residential Tower', 'Derry/Londonderry, BT48', 'Active', 4),
('Central Business Park', 'Lisburn Road, BT9', 'Planning', 1),
('Harbour View Bridge Upgrade', 'Bangor Quay, BT20', 'Completed', 4);
GO

INSERT INTO dbo.MEDIA_ASSETS (UserID, ProjectID, FileName, MediaType, BlobURL, UploadDate, Category, Notes) VALUES
(2, 1, 'riverside_foundation_pour_01.jpg', 'image',
 'https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/riverside_foundation_pour_01.jpg',
 '2026-11-18T09:15:00Z', 'Foundation',
 'North wing concrete pour completed ahead of schedule; slump test passed.'),
(3, 1, 'riverside_scaffolding_audit.jpg', 'image',
 'https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/riverside_scaffolding_audit.jpg',
 '2026-11-22T14:40:00Z', 'Safety',
 'Weekly edge-protection and harness anchor check passed on floors 1-3.'),
(2, 1, 'riverside_drone_overview.mp4', 'video',
 'https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/riverside_drone_overview.mp4',
 '2026-12-01T11:05:00Z', 'Drone Inspection',
 'Monthly aerial flyover capturing steel frame erection progress.'),
(2, 2, 'greenfield_steel_beams_l4.jpg', 'image',
 'https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/greenfield_steel_beams_l4.jpg',
 '2026-12-04T08:50:00Z', 'Structural',
 'Level 4 primary steel girders bolted and torqued to specification.'),
(3, 2, 'greenfield_electrical_riser.jpg', 'image',
 'https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/greenfield_electrical_riser.jpg',
 '2026-12-10T16:20:00Z', 'Electrical',
 'Main distribution conduit installed inside core B riser shaft.'),
(1, 3, 'central_park_site_survey.jpg', 'image',
 'https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/central_park_site_survey.jpg',
 '2026-12-14T10:30:00Z', 'Foundation',
 'Pre-excavation boundary pegs verified against CAD survey drawings.'),
(4, 4, 'harbour_bridge_final_coat.jpg', 'image',
 'https://<YOUR_STORAGE_ACCOUNT>.blob.core.windows.net/sitesnap-media/harbour_bridge_final_coat.jpg',
 '2026-12-19T13:10:00Z', 'Finishing',
 'Anti-corrosion marine paint finish complete; ready for client handover.');
GO

-- Quick verification queries
SELECT COUNT(*) AS TotalUsers   FROM dbo.USERS;
SELECT COUNT(*) AS TotalProjects FROM dbo.PROJECTS;
SELECT COUNT(*) AS TotalMedia   FROM dbo.MEDIA_ASSETS;
GO
