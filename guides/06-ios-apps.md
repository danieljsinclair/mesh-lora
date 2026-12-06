# iOS Apps for MeshCore and Meshtastic

## MeshCore iOS Apps

### Official MeshCore App
- **App Store**: Search "MeshCore" by Liam Cottle
- **Bundle ID**: `com.meshcore.app` (verify in App Store)
- **Features**: 
  - Connects to MeshCore devices over Bluetooth Low Energy (BLE)
  - Supports companion radio mode
  - Message sending/receiving
  - Node management
  - Channel configuration
  - Firmware updates via Bluetooth DFU

### Recommended Third-Party Apps
- **MeshCore Scanner** (by Jaroslaw Karas) - Good for scanning and basic interaction
- **MeshCore One** (by Nathaniel Chung) - Alternative UI

### Verification Tips
- Check the developer name matches "Liam Cottle" for the official app
- Look for recent updates (within last few months)
- Check reviews for MeshCore compatibility

## Meshtastic iOS Apps

### Official Meshtastic App
- **App Store**: Search "Meshtastic" by Meshtastic LLC
- **Bundle ID**: `com.meshtastic.ios` (verify in App Store)
- **Features**:
  - Full device configuration
  - Message sending/receiving
  - Channel management
  - Node database
  - Firmware updates via Bluetooth DFU
  - GPS position sharing

### Third-Party Alternatives
- **Mesh+ for Meshtastic** - Enhanced UI, additional features
- **MeshMapper** - Map visualization

## MeshCore Domain Clarification

### meshcore.io (Official)
- **Official MeshCore project website**: `https://meshcore.io`
- Maintained by the core MeshCore team (Liam Cottle et al.)
- Contains official documentation, firmware releases, and links to official apps

### meshcore.co.uk (Community/Fork)
- **Community/fork website**: `https://meshcore.co.uk`
- Maintained by community members (may include forks like MishMesh, MeshMesh)
- May host alternative firmwares (MishMesh, MeshMesh, WhisperOS)
- Not inherently fraudulent, but **not the official MeshCore project site**

### Recommendation
- For official MeshCore firmware and apps: Use **meshcore.io**
- For alternative firmwares (MishMesh, MeshMesh, WhisperOS): Check both sites and their respective GitHub repos
- Always verify firmware checksums before flashing
- The core MeshCore team maintains `meshcore.io` as the canonical source

## iOS App Recommendations by Use Case

### For MeshCore Development/Testing
1. **Official MeshCore app** - Best for standard use
2. **MeshCore Scanner** - Good for quick scans and debugging

### For Meshtastic Development/Testing
1. **Official Meshtastic app** - Best for standard use
2. **Mesh+ for Meshtastic** - Enhanced features

### For Firmware Updates (Bluetooth DFU)
- **nRF Connect for Mobile** (Nordic Semiconductor) - Universal BLE DFU tool
- **Meshtastic app** - Built-in DFU for Meshtastic firmware
- **MeshCore app** - Built-in DFU for MeshCore firmware

## Tips for iOS BLE Development

1. **Background BLE**: iOS restricts background BLE - keep app in foreground during DFU
2. **Location permissions**: Required for BLE scanning on iOS
3. **Bluetooth permissions**: Grant when prompted
4. **Background app refresh**: Enable for the app in Settings
5. **DFU mode**: Put device in DFU mode BEFORE opening DFU tool

## Useful Links
- Official MeshCore: https://meshcore.io
- MeshCore GitHub: https://github.com/meshcore-dev/MeshCore
- Meshtastic iOS: https://meshtastic.org/ios
- nRF Connect iOS: https://apps.apple.com/app/nrf-connect/id1054362403
- Meshtastic iOS: https://apps.apple.com/app/meshtastic/id1586432531
- MeshCore iOS: https://apps.apple.com/app/meshcore/id6742354151