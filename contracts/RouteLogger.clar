;; RouteLogger.clar
;; Core smart contract for logging and managing evacuation routes in conflict zones
;; Provides immutable logging, versioning, access controls, and additional features for robustness

;; Constants
(define-constant ERR-UNAUTHORIZED u100)
(define-constant ERR-INVALID-ID u101)
(define-constant ERR-ALREADY-EXISTS u102)
(define-constant ERR-PAUSED u103)
(define-constant ERR-INVALID-EMERGENCY-LEVEL u104)
(define-constant ERR-METADATA-TOO-LONG u105)
(define-constant ERR-NOT-OWNER u106)
(define-constant ERR-INVALID-VERSION u107)
(define-constant ERR-INVALID-CATEGORY u108)
(define-constant MAX_DESCRIPTION_LEN u500)
(define-constant MAX_GEO_DATA_LEN u200)
(define-constant MAX_NOTES_LEN u300)
(define-constant MAX_TAGS u10)

;; Data Variables
(define-data-var next-id uint u1)
(define-data-var contract-paused bool false)
(define-data-var contract-admin principal tx-sender)

;; Data Maps
(define-map routes
  { id: uint }
  {
    hash: (buff 32),              ;; SHA-256 hash of route data
    title: (string-ascii 100),    ;; Route title
    description: (string-utf8 500), ;; Detailed description
    geo-data: (string-ascii 200), ;; Encoded geo coordinates or path
    emergency-level: uint,        ;; 1 = critical, higher = lower priority
    creator: principal,           ;; Route creator (authority)
    timestamp: uint,              ;; Block height at creation
    last-updated: uint,           ;; Block height of last update
    active: bool                  ;; Whether the route is currently active
  }
)

(define-map route-versions
  { route-id: uint, version: uint }
  {
    updated-hash: (buff 32),
    update-notes: (string-utf8 300),
    timestamp: uint
  }
)

(define-map route-categories
  { route-id: uint }
  {
    category: (string-utf8 50),   ;; e.g., "urban", "rural", "mountain"
    tags: (list 10 (string-utf8 20)) ;; Tags for searchability
  }
)

(define-map route-collaborators
  { route-id: uint, collaborator: principal }
  {
    role: (string-utf8 50),       ;; e.g., "editor", "verifier"
    permissions: (list 5 (string-utf8 20)), ;; e.g., "update", "verify"
    added-at: uint
  }
)

(define-map route-status
  { route-id: uint }
  {
    status: (string-utf8 20),     ;; e.g., "verified", "pending", "deprecated"
    visibility: bool,             ;; Public or restricted
    last-updated: uint
  }
)

(define-map route-endorsements
  { route-id: uint, endorser: principal }
  {
    endorsement-level: uint,      ;; 1-5 rating
    comments: (string-utf8 200),
    timestamp: uint
  }
)

;; Public Functions

;; Log a new route
(define-public (log-route 
  (hash (buff 32)) 
  (title (string-ascii 100)) 
  (description (string-utf8 500)) 
  (geo-data (string-ascii 200)) 
  (emergency-level uint))
  (let
    (
      (id (var-get next-id))
      (current-block block-height)
    )
    (asserts! (not (var-get contract-paused)) (err ERR-PAUSED))
    ;; Assuming integration with AccessControl.clar for permissions
    ;; For now, assume tx-sender is authorized
    (asserts! (> emergency-level u0) (err ERR-INVALID-EMERGENCY-LEVEL))
    (asserts! (<= (len description) MAX_DESCRIPTION_LEN) (err ERR-METADATA-TOO-LONG))
    (asserts! (<= (len geo-data) MAX_GEO_DATA_LEN) (err ERR-METADATA-TOO-LONG))
    (map-set routes
      { id: id }
      {
        hash: hash,
        title: title,
        description: description,
        geo-data: geo-data,
        emergency-level: emergency-level,
        creator: tx-sender,
        timestamp: current-block,
        last-updated: current-block,
        active: true
      }
    )
    (var-set next-id (+ id u1))
    (ok id)
  )
)

;; Update an existing route (creates a new version)
(define-public (update-route 
  (route-id uint) 
  (new-hash (buff 32)) 
  (version uint) 
  (notes (string-utf8 300)))
  (let
    (
      (route (unwrap! (map-get? routes {id: route-id}) (err ERR-INVALID-ID)))
      (current-block block-height)
    )
    (asserts! (not (var-get contract-paused)) (err ERR-PAUSED))
    (asserts! (is-eq (get creator route) tx-sender) (err ERR-NOT-OWNER))
    (asserts! (> version u0) (err ERR-INVALID-VERSION))
    (asserts! (<= (len notes) MAX_NOTES_LEN) (err ERR-METADATA-TOO-LONG))
    (map-set route-versions
      { route-id: route-id, version: version }
      {
        updated-hash: new-hash,
        update-notes: notes,
        timestamp: current-block
      }
    )
    (map-set routes
      { id: route-id }
      (merge route { last-updated: current-block })
    )
    (ok true)
  )
)

;; Transfer ownership of a route
(define-public (transfer-ownership (route-id uint) (new-owner principal))
  (let
    (
      (route (unwrap! (map-get? routes {id: route-id}) (err ERR-INVALID-ID)))
    )
    (asserts! (not (var-get contract-paused)) (err ERR-PAUSED))
    (asserts! (is-eq (get creator route) tx-sender) (err ERR-NOT-OWNER))
    (map-set routes
      { id: route-id }
      (merge route { creator: new-owner })
    )
    (ok true)
  )
)

;; Add category and tags to a route
(define-public (add-category
  (route-id uint)
  (category (string-utf8 50))
  (tags (list 10 (string-utf8 20))))
  (let
    (
      (route (unwrap! (map-get? routes {id: route-id}) (err ERR-INVALID-ID)))
    )
    (asserts! (not (var-get contract-paused)) (err ERR-PAUSED))
    (asserts! (is-eq (get creator route) tx-sender) (err ERR-NOT-OWNER))
    (asserts! (not (is-eq category "")) (err ERR-INVALID-CATEGORY))
    (map-set route-categories
      { route-id: route-id }
      { category: category, tags: tags }
    )
    (ok true)
  )
)

;; Add collaborator to a route
(define-public (add-collaborator
  (route-id uint)
  (collaborator principal)
  (role (string-utf8 50))
  (permissions (list 5 (string-utf8 20))))
  (let
    (
      (route (unwrap! (map-get? routes {id: route-id}) (err ERR-INVALID-ID)))
      (current-block block-height)
    )
    (asserts! (not (var-get contract-paused)) (err ERR-PAUSED))
    (asserts! (is-eq (get creator route) tx-sender) (err ERR-NOT-OWNER))
    (map-set route-collaborators
      { route-id: route-id, collaborator: collaborator }
      {
        role: role,
        permissions: permissions,
        added-at: current-block
      }
    )
    (ok true)
  )
)

;; Update route status
(define-public (update-status
  (route-id uint)
  (status (string-utf8 20))
  (visibility bool))
  (let
    (
      (route (unwrap! (map-get? routes {id: route-id}) (err ERR-INVALID-ID)))
      (current-block block-height)
    )
    (asserts! (not (var-get contract-paused)) (err ERR-PAUSED))
    (asserts! (is-eq (get creator route) tx-sender) (err ERR-NOT-OWNER))
    (map-set route-status
      { route-id: route-id }
      {
        status: status,
        visibility: visibility,
        last-updated: current-block
      }
    )
    (ok true)
  )
)

;; Endorse a route
(define-public (endorse-route
  (route-id uint)
  (endorsement-level uint)
  (comments (string-utf8 200)))
  (let
    (
      (route (unwrap! (map-get? routes {id: route-id}) (err ERR-INVALID-ID)))
      (current-block block-height)
    )
    (asserts! (not (var-get contract-paused)) (err ERR-PAUSED))
    (asserts! (and (>= endorsement-level u1) (<= endorsement-level u5)) (err ERR-INVALID-EMERGENCY-LEVEL))
    (asserts! (get active route) (err ERR-INVALID-ID))
    (map-set route-endorsements
      { route-id: route-id, endorser: tx-sender }
      {
        endorsement-level: endorsement-level,
        comments: comments,
        timestamp: current-block
      }
    )
    (ok true)
  )
)

;; Admin functions
(define-public (pause-contract)
  (begin
    (asserts! (is-eq tx-sender (var-get contract-admin)) (err ERR-UNAUTHORIZED))
    (var-set contract-paused true)
    (ok true)
  )
)

(define-public (unpause-contract)
  (begin
    (asserts! (is-eq tx-sender (var-get contract-admin)) (err ERR-UNAUTHORIZED))
    (var-set contract-paused false)
    (ok true)
  )
)

(define-public (set-admin (new-admin principal))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-admin)) (err ERR-UNAUTHORIZED))
    (var-set contract-admin new-admin)
    (ok true)
  )
)

;; Read-Only Functions

(define-read-only (get-route-details (route-id uint))
  (map-get? routes { id: route-id })
)

(define-read-only (get-route-version (route-id uint) (version uint))
  (map-get? route-versions { route-id: route-id, version: version })
)

(define-read-only (get-route-category (route-id uint))
  (map-get? route-categories { route-id: route-id })
)

(define-read-only (get-collaborator (route-id uint) (collaborator principal))
  (map-get? route-collaborators { route-id: route-id, collaborator: collaborator })
)

(define-read-only (get-status (route-id uint))
  (map-get? route-status { route-id: route-id })
)

(define-read-only (get-endorsement (route-id uint) (endorser principal))
  (map-get? route-endorsements { route-id: route-id, endorser: endorser })
)

(define-read-only (is-paused)
  (var-get contract-paused)
)

(define-read-only (get-next-id)
  (var-get next-id)
)

(define-read-only (get-admin)
  (var-get contract-admin)
)