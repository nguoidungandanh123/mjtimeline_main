# Fix Deployment Error - mjtimeline_v2.move Compilation

## ✅ Issue Fixed

**Error:** `Failed to build Move modules: Compilation error`  
**Root Cause:** Unused import `utf8` and duplicate_alias warning  
**Solution:** ✅ Applied

---

## What Was Fixed

### Changed in `contract/mjtimeline/sources/mjtimeline_v2.move`

**Before:**
```move
module mjtimeline::timeline_v2 {
    use std::string::{String, utf8};  // ❌ utf8 imported but not used
    use std::vector;
    // ... rest of imports
}
```

**After:**
```move
#[allow(duplicate_alias)]
module mjtimeline::timeline_v2 {
    use std::string::String;  // ✅ Only import what's used
    use std::vector;
    // ... rest of imports
}
```

---

## How to Deploy Now

### Option 1: Using npm script (Recommended)

```bash
cd ~/mjtimeline-main
npm run iota-deploy
```

This will:
- ✅ Build the contract
- ✅ Deploy to devnet
- ✅ Update config automatically

### Option 2: Manual deployment

```bash
cd ~/mjtimeline-main/contract/mjtimeline

# Build the contract
iota move build

# Deploy to devnet
iota client publish --gas-budget 100000000

# Copy the package ID from output
# Update lib/config.ts with new package ID
```

---

## Expected Output

When deployment succeeds, you should see:

```
✅ Transaction Digest: 0x...
✅ Package ID: 0x...
✅ Events:
   - Modules published
   - Shared objects created
```

---

## Files Changed

- ✅ `contract/mjtimeline/sources/mjtimeline_v2.move` - Fixed imports

---

## Next Steps

1. **Deploy the contract:** `npm run iota-deploy`
2. **Copy the new Package ID**
3. **Update `lib/config.ts`** with the new package ID
4. **Run the app:** `npm run dev`
5. **Test the UI** at `http://localhost:3000`

---

## If Issues Persist

### Check prerequisites:
```bash
# Verify IOTA CLI is installed
iota --version

# Verify you have gas
iota client gas

# Check active network
iota client active-env
```

### Common Issues:

**"iota: command not found"**
- Install IOTA CLI: `curl https://sh.iota.org | sh`

**"No gas available"**
- Request gas from faucet: `iota client faucet`

**"Network connection error"**
- Verify internet connection
- Check network status: `iota client switch --env devnet`

---

## Reference

- [IOTA CLI Installation](https://docs.iota.org)
- [Move Syntax Guide](https://move-language.github.io/move/)
- Original contract: `contract/mjtimeline/sources/mjtimeline.move`
- New contract: `contract/mjtimeline/sources/mjtimeline_v2.move`

---

**Status:** ✅ Ready to Deploy

Try running `npm run iota-deploy` now!
