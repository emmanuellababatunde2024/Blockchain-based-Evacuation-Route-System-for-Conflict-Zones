// RouteLogger.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";

// Interfaces for type safety
interface ClarityResponse<T> {
  ok: boolean;
  value: T | number; // number for error codes
}

interface RouteRecord {
  hash: Buffer;
  title: string;
  description: string;
  geoData: string;
  emergencyLevel: number;
  creator: string;
  timestamp: number;
  lastUpdated: number;
  active: boolean;
}

interface VersionRecord {
  updatedHash: Buffer;
  updateNotes: string;
  timestamp: number;
}

interface CategoryRecord {
  category: string;
  tags: string[];
}

interface CollaboratorRecord {
  role: string;
  permissions: string[];
  addedAt: number;
}

interface StatusRecord {
  status: string;
  visibility: boolean;
  lastUpdated: number;
}

interface EndorsementRecord {
  endorsementLevel: number;
  comments: string;
  timestamp: number;
}

interface ContractState {
  nextId: number;
  paused: boolean;
  admin: string;
  routes: Map<number, RouteRecord>;
  routeVersions: Map<string, VersionRecord>; // Key: `${routeId}-${version}`
  routeCategories: Map<number, CategoryRecord>;
  routeCollaborators: Map<string, CollaboratorRecord>; // Key: `${routeId}-${collaborator}`
  routeStatus: Map<number, StatusRecord>;
  routeEndorsements: Map<string, EndorsementRecord>; // Key: `${routeId}-${endorser}`
}

// Mock contract implementation
class RouteLoggerMock {
  private state: ContractState = {
    nextId: 1,
    paused: false,
    admin: "deployer",
    routes: new Map(),
    routeVersions: new Map(),
    routeCategories: new Map(),
    routeCollaborators: new Map(),
    routeStatus: new Map(),
    routeEndorsements: new Map(),
  };

  private ERR_UNAUTHORIZED = 100;
  private ERR_INVALID_ID = 101;
  private ERR_ALREADY_EXISTS = 102;
  private ERR_PAUSED = 103;
  private ERR_INVALID_EMERGENCY_LEVEL = 104;
  private ERR_METADATA_TOO_LONG = 105;
  private ERR_NOT_OWNER = 106;
  private ERR_INVALID_VERSION = 107;
  private ERR_INVALID_CATEGORY = 108;
  private MAX_DESCRIPTION_LEN = 500;
  private MAX_GEO_DATA_LEN = 200;
  private MAX_NOTES_LEN = 300;

  private getCurrentBlock(): number {
    return Date.now(); // Mock block height
  }

  logRoute(
    caller: string,
    hash: Buffer,
    title: string,
    description: string,
    geoData: string,
    emergencyLevel: number
  ): ClarityResponse<number> {
    if (this.state.paused) {
      return { ok: false, value: this.ERR_PAUSED };
    }
    if (emergencyLevel <= 0) {
      return { ok: false, value: this.ERR_INVALID_EMERGENCY_LEVEL };
    }
    if (description.length > this.MAX_DESCRIPTION_LEN) {
      return { ok: false, value: this.ERR_METADATA_TOO_LONG };
    }
    if (geoData.length > this.MAX_GEO_DATA_LEN) {
      return { ok: false, value: this.ERR_METADATA_TOO_LONG };
    }
    const id = this.state.nextId;
    const timestamp = this.getCurrentBlock();
    this.state.routes.set(id, {
      hash,
      title,
      description,
      geoData,
      emergencyLevel,
      creator: caller,
      timestamp,
      lastUpdated: timestamp,
      active: true,
    });
    this.state.nextId += 1;
    return { ok: true, value: id };
  }

  updateRoute(
    caller: string,
    routeId: number,
    newHash: Buffer,
    version: number,
    notes: string
  ): ClarityResponse<boolean> {
    if (this.state.paused) {
      return { ok: false, value: this.ERR_PAUSED };
    }
    const route = this.state.routes.get(routeId);
    if (!route) {
      return { ok: false, value: this.ERR_INVALID_ID };
    }
    if (route.creator !== caller) {
      return { ok: false, value: this.ERR_NOT_OWNER };
    }
    if (version <= 0) {
      return { ok: false, value: this.ERR_INVALID_VERSION };
    }
    if (notes.length > this.MAX_NOTES_LEN) {
      return { ok: false, value: this.ERR_METADATA_TOO_LONG };
    }
    const timestamp = this.getCurrentBlock();
    const key = `${routeId}-${version}`;
    this.state.routeVersions.set(key, {
      updatedHash: newHash,
      updateNotes: notes,
      timestamp,
    });
    route.lastUpdated = timestamp;
    this.state.routes.set(routeId, route);
    return { ok: true, value: true };
  }

  transferOwnership(
    caller: string,
    routeId: number,
    newOwner: string
  ): ClarityResponse<boolean> {
    if (this.state.paused) {
      return { ok: false, value: this.ERR_PAUSED };
    }
    const route = this.state.routes.get(routeId);
    if (!route) {
      return { ok: false, value: this.ERR_INVALID_ID };
    }
    if (route.creator !== caller) {
      return { ok: false, value: this.ERR_NOT_OWNER };
    }
    route.creator = newOwner;
    this.state.routes.set(routeId, route);
    return { ok: true, value: true };
  }

  addCategory(
    caller: string,
    routeId: number,
    category: string,
    tags: string[]
  ): ClarityResponse<boolean> {
    if (this.state.paused) {
      return { ok: false, value: this.ERR_PAUSED };
    }
    const route = this.state.routes.get(routeId);
    if (!route) {
      return { ok: false, value: this.ERR_INVALID_ID };
    }
    if (route.creator !== caller) {
      return { ok: false, value: this.ERR_NOT_OWNER };
    }
    if (category === "") {
      return { ok: false, value: this.ERR_INVALID_CATEGORY };
    }
    this.state.routeCategories.set(routeId, { category, tags });
    return { ok: true, value: true };
  }

  addCollaborator(
    caller: string,
    routeId: number,
    collaborator: string,
    role: string,
    permissions: string[]
  ): ClarityResponse<boolean> {
    if (this.state.paused) {
      return { ok: false, value: this.ERR_PAUSED };
    }
    const route = this.state.routes.get(routeId);
    if (!route) {
      return { ok: false, value: this.ERR_INVALID_ID };
    }
    if (route.creator !== caller) {
      return { ok: false, value: this.ERR_NOT_OWNER };
    }
    const timestamp = this.getCurrentBlock();
    const key = `${routeId}-${collaborator}`;
    this.state.routeCollaborators.set(key, {
      role,
      permissions,
      addedAt: timestamp,
    });
    return { ok: true, value: true };
  }

  updateStatus(
    caller: string,
    routeId: number,
    status: string,
    visibility: boolean
  ): ClarityResponse<boolean> {
    if (this.state.paused) {
      return { ok: false, value: this.ERR_PAUSED };
    }
    const route = this.state.routes.get(routeId);
    if (!route) {
      return { ok: false, value: this.ERR_INVALID_ID };
    }
    if (route.creator !== caller) {
      return { ok: false, value: this.ERR_NOT_OWNER };
    }
    const timestamp = this.getCurrentBlock();
    this.state.routeStatus.set(routeId, {
      status,
      visibility,
      lastUpdated: timestamp,
    });
    return { ok: true, value: true };
  }

  endorseRoute(
    caller: string,
    routeId: number,
    endorsementLevel: number,
    comments: string
  ): ClarityResponse<boolean> {
    if (this.state.paused) {
      return { ok: false, value: this.ERR_PAUSED };
    }
    const route = this.state.routes.get(routeId);
    if (!route) {
      return { ok: false, value: this.ERR_INVALID_ID };
    }
    if (!route.active) {
      return { ok: false, value: this.ERR_INVALID_ID };
    }
    if (endorsementLevel < 1 || endorsementLevel > 5) {
      return { ok: false, value: this.ERR_INVALID_EMERGENCY_LEVEL };
    }
    const timestamp = this.getCurrentBlock();
    const key = `${routeId}-${caller}`;
    this.state.routeEndorsements.set(key, {
      endorsementLevel,
      comments,
      timestamp,
    });
    return { ok: true, value: true };
  }

  pauseContract(caller: string): ClarityResponse<boolean> {
    if (caller !== this.state.admin) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.paused = true;
    return { ok: true, value: true };
  }

  unpauseContract(caller: string): ClarityResponse<boolean> {
    if (caller !== this.state.admin) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.paused = false;
    return { ok: true, value: true };
  }

  setAdmin(caller: string, newAdmin: string): ClarityResponse<boolean> {
    if (caller !== this.state.admin) {
      return { ok: false, value: this.ERR_UNAUTHORIZED };
    }
    this.state.admin = newAdmin;
    return { ok: true, value: true };
  }

  getRouteDetails(routeId: number): ClarityResponse<RouteRecord | null> {
    return { ok: true, value: this.state.routes.get(routeId) ?? null };
  }

  getRouteVersion(
    routeId: number,
    version: number
  ): ClarityResponse<VersionRecord | null> {
    const key = `${routeId}-${version}`;
    return { ok: true, value: this.state.routeVersions.get(key) ?? null };
  }

  getRouteCategory(routeId: number): ClarityResponse<CategoryRecord | null> {
    return { ok: true, value: this.state.routeCategories.get(routeId) ?? null };
  }

  getCollaborator(
    routeId: number,
    collaborator: string
  ): ClarityResponse<CollaboratorRecord | null> {
    const key = `${routeId}-${collaborator}`;
    return { ok: true, value: this.state.routeCollaborators.get(key) ?? null };
  }

  getStatus(routeId: number): ClarityResponse<StatusRecord | null> {
    return { ok: true, value: this.state.routeStatus.get(routeId) ?? null };
  }

  getEndorsement(
    routeId: number,
    endorser: string
  ): ClarityResponse<EndorsementRecord | null> {
    const key = `${routeId}-${endorser}`;
    return { ok: true, value: this.state.routeEndorsements.get(key) ?? null };
  }

  isPaused(): ClarityResponse<boolean> {
    return { ok: true, value: this.state.paused };
  }

  getNextId(): ClarityResponse<number> {
    return { ok: true, value: this.state.nextId };
  }

  getAdmin(): ClarityResponse<string> {
    return { ok: true, value: this.state.admin };
  }
}

// Test setup
const accounts = {
  deployer: "deployer",
  authority: "authority_1",
  user1: "user_1",
  user2: "user_2",
};

describe("RouteLogger Contract", () => {
  let contract: RouteLoggerMock;

  beforeEach(() => {
    contract = new RouteLoggerMock();
    vi.resetAllMocks();
  });

  it("should allow authorized user to log a new route", () => {
    const hash = Buffer.from("test-hash");
    const result = contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Detailed desc",
      "geo:123,456",
      1
    );
    expect(result).toEqual({ ok: true, value: 1 });

    const details = contract.getRouteDetails(1);
    expect(details.ok).toBe(true);
    expect(details.value).toMatchObject({
      hash,
      title: "Safe Path",
      description: "Detailed desc",
      geoData: "geo:123,456",
      emergencyLevel: 1,
      creator: accounts.authority,
      active: true,
    });
  });

  it("should prevent logging when paused", () => {
    contract.pauseContract(accounts.deployer);
    const hash = Buffer.from("test-hash");
    const result = contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Detailed desc",
      "geo:123,456",
      1
    );
    expect(result).toEqual({ ok: false, value: 103 });
  });

  it("should allow owner to update route with new version", () => {
    const hash = Buffer.from("original-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );

    const newHash = Buffer.from("new-hash");
    const updateResult = contract.updateRoute(
      accounts.authority,
      1,
      newHash,
      2,
      "Updated notes"
    );
    expect(updateResult).toEqual({ ok: true, value: true });

    const version = contract.getRouteVersion(1, 2);
    expect(version.ok).toBe(true);
    expect(version.value).toMatchObject({
      updatedHash: newHash,
      updateNotes: "Updated notes",
    });
  });

  it("should prevent non-owner from updating route", () => {
    const hash = Buffer.from("original-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );

    const newHash = Buffer.from("new-hash");
    const updateResult = contract.updateRoute(
      accounts.user1,
      1,
      newHash,
      2,
      "Updated notes"
    );
    expect(updateResult).toEqual({ ok: false, value: 106 });
  });

  it("should allow owner to transfer ownership", () => {
    const hash = Buffer.from("test-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );

    const transferResult = contract.transferOwnership(
      accounts.authority,
      1,
      accounts.user1
    );
    expect(transferResult).toEqual({ ok: true, value: true });

    const details = contract.getRouteDetails(1);
    expect(details.value?.creator).toBe(accounts.user1);
  });

  it("should allow owner to add category", () => {
    const hash = Buffer.from("test-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );

    const addResult = contract.addCategory(
      accounts.authority,
      1,
      "urban",
      ["safe", "quick"]
    );
    expect(addResult).toEqual({ ok: true, value: true });

    const category = contract.getRouteCategory(1);
    expect(category.value).toEqual({ category: "urban", tags: ["safe", "quick"] });
  });

  it("should allow owner to add collaborator", () => {
    const hash = Buffer.from("test-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );

    const addResult = contract.addCollaborator(
      accounts.authority,
      1,
      accounts.user2,
      "editor",
      ["update", "verify"]
    );
    expect(addResult).toEqual({ ok: true, value: true });

    const collab = contract.getCollaborator(1, accounts.user2);
    expect(collab.value).toMatchObject({
      role: "editor",
      permissions: ["update", "verify"],
    });
  });

  it("should allow owner to update status", () => {
    const hash = Buffer.from("test-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );

    const updateResult = contract.updateStatus(
      accounts.authority,
      1,
      "verified",
      true
    );
    expect(updateResult).toEqual({ ok: true, value: true });

    const status = contract.getStatus(1);
    expect(status.value).toMatchObject({ status: "verified", visibility: true });
  });

  it("should allow user to endorse route", () => {
    const hash = Buffer.from("test-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );

    const endorseResult = contract.endorseRoute(
      accounts.user1,
      1,
      5,
      "Highly reliable"
    );
    expect(endorseResult).toEqual({ ok: true, value: true });

    const endorsement = contract.getEndorsement(1, accounts.user1);
    expect(endorsement.value).toMatchObject({
      endorsementLevel: 5,
      comments: "Highly reliable",
    });
  });

  it("should prevent endorsement on inactive route", () => {
    const hash = Buffer.from("test-hash");
    contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      "Desc",
      "geo",
      1
    );
    // Manually set to inactive for test
    const route = contract.getRouteDetails(1).value!;
    route.active = false;
    contract.state.routes.set(1, route);

    const endorseResult = contract.endorseRoute(
      accounts.user1,
      1,
      5,
      "Comments"
    );
    expect(endorseResult).toEqual({ ok: false, value: 101 });
  });

  it("should allow admin to pause and unpause", () => {
    let pauseResult = contract.pauseContract(accounts.deployer);
    expect(pauseResult).toEqual({ ok: true, value: true });
    expect(contract.isPaused()).toEqual({ ok: true, value: true });

    const unpauseResult = contract.unpauseContract(accounts.deployer);
    expect(unpauseResult).toEqual({ ok: true, value: true });
    expect(contract.isPaused()).toEqual({ ok: true, value: false });
  });

  it("should prevent non-admin from pausing", () => {
    const pauseResult = contract.pauseContract(accounts.user1);
    expect(pauseResult).toEqual({ ok: false, value: 100 });
  });

  it("should prevent logging with invalid metadata length", () => {
    const hash = Buffer.from("test-hash");
    const longDesc = "a".repeat(501);
    const result = contract.logRoute(
      accounts.authority,
      hash,
      "Safe Path",
      longDesc,
      "geo",
      1
    );
    expect(result).toEqual({ ok: false, value: 105 });
  });
});