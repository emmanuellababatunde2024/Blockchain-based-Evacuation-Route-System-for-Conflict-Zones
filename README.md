# 🚨 Blockchain-based Evacuation Route System for Conflict Zones

Welcome to a decentralized solution for ensuring safe navigation during conflicts! This Web3 project uses the Stacks blockchain and Clarity smart contracts to enable immutable logging of evacuation routes. Trusted authorities (e.g., humanitarian organizations or local governments) can log routes, making them tamper-proof and verifiable by locals via mobile apps. This solves the real-world problem of unreliable or manipulated information in crisis situations, where centralized systems can be hacked, censored, or altered, potentially endangering lives.

By leveraging blockchain's immutability, routes are timestamped and versioned, allowing real-time verification without intermediaries. Locals can access routes through dApps or integrated mobile apps, scanning QR codes or querying the chain to confirm authenticity during evacuations.

## ✨ Features

🔒 Immutable storage of evacuation routes with cryptographic hashes for maps and descriptions  
⏰ Timestamped logging to track updates and historical versions  
✅ Instant verification of route authenticity by any user  
📍 Geo-referenced data (stored as hashes or coordinates) for app integration  
🛡️ Access controls to ensure only verified authorities can log or update routes  
🚨 Emergency alert integration for notifying users of changes  
📊 Community verification through voting to flag or endorse routes  
🔄 Versioning system to handle route updates without losing history  
📱 App-friendly queries for real-time navigation during conflicts  
🚫 Prevention of spam or duplicate submissions via unique identifiers

## 🛠 How It Works

**For Authorities (Route Loggers)**  
- Generate a SHA-256 hash of the route data (e.g., map image, GPS coordinates, instructions).  
- Call the `log-route` function in the RouteLogger contract with:  
  - Route hash  
  - Descriptive title (e.g., "Safe Path from Zone A to Shelter B")  
  - Geo-data (coordinates or encoded path)  
  - Emergency level (e.g., high priority)  
- The system timestamps it immutably and emits an event for notifications. Updates create new versions linked to the original.

**For Locals (Verifiers)**  
- Use a mobile app or dApp to query the chain via the RouteVerifier contract.  
- Input a route ID or hash to get details, timestamp, and verification status.  
- Verify ownership and integrity instantly—e.g., call `verify-route` to check against the hash.  
- If community voting is enabled, see endorsement scores to gauge reliability.

**Integration with Apps**  
- Routes can be fetched via Clarity's read-only functions and displayed on maps (e.g., integrated with off-chain services like Google Maps APIs).  
- Notifications for updates can trigger push alerts through oracle integrations or wallet apps.

This setup ensures routes can't be altered post-logging, providing trust in high-stakes scenarios like wars, natural disasters, or civil unrest.

## 📚 Smart Contracts Overview

The project is modularized into 8 Clarity smart contracts for scalability, security, and separation of concerns. Each contract handles a specific aspect, interacting via cross-contract calls. Below is a high-level description of each:

1. **UserRegistry.clar**  
   - Manages registration of users (authorities and locals).  
   - Functions: `register-user` (with role: authority or verifier), `get-user-role`.  
   - Ensures only verified authorities (e.g., via KYC or DAO approval) can log routes.

2. **AccessControl.clar**  
   - Handles permissions and roles.  
   - Functions: `grant-role`, `revoke-role`, `has-permission`.  
   - Integrates with UserRegistry to enforce who can call logging functions.

3. **RouteLogger.clar**  
   - Core contract for logging new routes.  
   - Functions: `log-route` (stores hash, title, description, geo-data), `update-route` (creates a new version).  
   - Emits events for notifications and prevents duplicates via unique IDs.

4. **TimestampService.clar**  
   - Provides immutable timestamping using Stacks' block height.  
   - Functions: `get-timestamp`, `attach-timestamp` (links to route logs).  
   - Ensures chronological proof for route history.

5. **RouteVerifier.clar**  
   - Allows verification of logged routes.  
   - Functions: `verify-route` (checks hash integrity and ownership), `get-route-details`.  
   - Read-only queries for apps to fetch and display data.

6. **VersioningSystem.clar**  
   - Manages route versions for updates.  
   - Functions: `create-version`, `get-version-history`.  
   - Links new logs to originals, maintaining an audit trail.

7. **CommunityVoting.clar**  
   - Enables locals to vote on route reliability.  
   - Functions: `vote-on-route` (endorse or flag), `get-vote-score`.  
   - Uses token-based voting to prevent sybil attacks, improving community trust.

8. **NotificationHub.clar**  
   - Handles events and alerts for route changes.  
   - Functions: `subscribe-to-alerts`, `emit-notification`.  
   - Integrates with off-chain listeners for push notifications to users.

## 🏗 Deployment and Usage

- **Stack:** Built on Stacks blockchain with Clarity for all contracts.  
- **Development:** Use the Clarinet tool for local testing and deployment.  
- **Example Code Snippet (in Clarity):**  
  ```clarity
  (define-public (log-route (route-hash (buff 32)) (title (string-ascii 100)) (description (string-utf8 500)))
    (begin
      (asserts! (has-permission tx-sender 'logger) (err u403))
      (map-set routes {id: (var-get next-id)} {hash: route-hash, title: title, description: description, timestamp: block-height})
      (var-set next-id (+ (var-get next-id) u1))
      (ok (var-get next-id))))
  ```  
- **Testing:** Simulate conflicts by logging sample routes and verifying them via queries.  
- **Future Enhancements:** Integrate with oracles for real-time geo-updates or NFTs for route ownership.

This project empowers communities in conflict zones by decentralizing critical information, potentially saving lives through verifiable, tamper-proof data. Let's build a safer world! 🚀