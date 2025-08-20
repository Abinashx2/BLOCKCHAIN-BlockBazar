const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ProductCertificate", function () {
  let productCertificate;
  let owner;
  let addr1;
  let addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    const ProductCertificate = await ethers.getContractFactory("ProductCertificate");
    productCertificate = await ProductCertificate.deploy();
  });

  it("Should deploy with correct name and symbol", async function () {
    expect(await productCertificate.name()).to.equal("ProductCertificate");
    expect(await productCertificate.symbol()).to.equal("PRDCERT");
  });

  it("Should mint a new certificate", async function () {
    // Use valid hex characters (0-9, a-f)
    const productHash = "0x" + "a".repeat(64); // 32-byte hash
    const tokenURI = "https://example.com/metadata/1";
    
    await expect(productCertificate.connect(owner).mintCertificate(productHash, tokenURI, true))
      .to.emit(productCertificate, "ProductCertificateMinted");
  });

  it("Should update product status", async function () {
    const productHash = "0x" + "b".repeat(64);
    const tokenURI = "https://example.com/metadata/1";
    
    const tx = await productCertificate.connect(owner).mintCertificate(productHash, tokenURI, true);
    const receipt = await tx.wait();
    
    // Get tokenId from transaction receipt
    const tokenId = await getTokenIdFromReceipt(receipt, productCertificate);
    
    await expect(productCertificate.updateProductStatus(tokenId, 1)) // Shipped
      .to.emit(productCertificate, "ProductStatusUpdated");
    
    const info = await productCertificate.getProductInfo(tokenId);
    expect(info.status).to.equal(1); // Shipped
  });

  // SECURITY TESTS
  it("Should prevent non-owners from minting certificates", async function () {
    const productHash = "0x" + "c".repeat(64);
    const tokenURI = "https://example.com/metadata/1";
    
    await expect(
      productCertificate.connect(addr1).mintCertificate(productHash, tokenURI, true)
    ).to.be.revertedWith("Ownable: caller is not the owner");
  });

  it("Should prevent transfers when product is locked", async function () {
    const productHash = "0x" + "d".repeat(64);
    const tokenURI = "https://example.com/metadata/1";
    
    const tx = await productCertificate.connect(owner).mintCertificate(productHash, tokenURI, true);
    const receipt = await tx.wait();
    
    const tokenId = await getTokenIdFromReceipt(receipt, productCertificate);

    await expect(
      productCertificate.transferFrom(owner.address, addr1.address, tokenId)
    ).to.be.revertedWith("Transfers locked until product is delivered");
  });

  it("Should allow transfers after product is delivered", async function () {
    const productHash = "0x" + "e".repeat(64);
    const tokenURI = "https://example.com/metadata/1";
    
    const tx = await productCertificate.connect(owner).mintCertificate(productHash, tokenURI, true);
    const receipt = await tx.wait();
    
    const tokenId = await getTokenIdFromReceipt(receipt, productCertificate);

    // Update status to Delivered (which should unlock transfers)
    await productCertificate.updateProductStatus(tokenId, 2); // Delivered

    // Transfer should work now
    await expect(
      productCertificate.transferFrom(owner.address, addr1.address, tokenId)
    ).to.not.be.reverted;
  });

  it("Should return correct product information", async function () {
    const productHash = "0x" + "f".repeat(64);
    const tokenURI = "https://example.com/metadata/1";
    
    const tx = await productCertificate.connect(owner).mintCertificate(productHash, tokenURI, true);
    const receipt = await tx.wait();
    
    const tokenId = await getTokenIdFromReceipt(receipt, productCertificate);

    const info = await productCertificate.getProductInfo(tokenId);
    
    expect(info.productHash).to.equal(productHash);
    expect(info.status).to.equal(0); // Manufactured
    expect(info.isTransferLocked).to.equal(true);
    expect(info.manufacturer).to.equal(owner.address);
  });

  it("Should handle multiple status updates correctly", async function () {
    const productHash = "0x" + "1".repeat(64);
    const tokenURI = "https://example.com/metadata/1";
    
    const tx = await productCertificate.connect(owner).mintCertificate(productHash, tokenURI, true);
    const receipt = await tx.wait();
    
    const tokenId = await getTokenIdFromReceipt(receipt, productCertificate);

    // Test all status transitions
    await productCertificate.updateProductStatus(tokenId, 1); // Shipped
    let info = await productCertificate.getProductInfo(tokenId);
    expect(info.status).to.equal(1);

    await productCertificate.updateProductStatus(tokenId, 2); // Delivered
    info = await productCertificate.getProductInfo(tokenId);
    expect(info.status).to.equal(2);
    expect(info.isTransferLocked).to.equal(false); // Should be unlocked after delivery
  });

  it("Should handle multiple product certificates", async function () {
    // Mint first certificate
    const productHash1 = "0x" + "1".repeat(64);
    const tokenURI1 = "https://example.com/metadata/1";
    
    const tx1 = await productCertificate.connect(owner).mintCertificate(productHash1, tokenURI1, true);
    const receipt1 = await tx1.wait();
    const tokenId1 = await getTokenIdFromReceipt(receipt1, productCertificate);

    // Mint second certificate
    const productHash2 = "0x" + "2".repeat(64);
    const tokenURI2 = "https://example.com/metadata/2";
    
    const tx2 = await productCertificate.connect(owner).mintCertificate(productHash2, tokenURI2, false);
    const receipt2 = await tx2.wait();
    const tokenId2 = await getTokenIdFromReceipt(receipt2, productCertificate);

    // Verify both exist and have correct data
    const info1 = await productCertificate.getProductInfo(tokenId1);
    const info2 = await productCertificate.getProductInfo(tokenId2);

    expect(info1.productHash).to.equal(productHash1);
    expect(info2.productHash).to.equal(productHash2);
    expect(info1.isTransferLocked).to.equal(true);
    expect(info2.isTransferLocked).to.equal(false);
  });

  // Updated helper function to extract tokenId from receipt
  async function getTokenIdFromReceipt(receipt, contract) {
    // Method 1: Try to find the event in the events array
    if (receipt.events && receipt.events.length > 0) {
      const event = receipt.events.find(e => e.event === "ProductCertificateMinted");
      if (event && event.args && event.args.tokenId) {
        return event.args.tokenId.toString();
      }
    }
    
    // Method 2: Parse logs using the contract interface
    if (receipt.logs && receipt.logs.length > 0) {
      for (const log of receipt.logs) {
        try {
          // Use the contract's interface to parse the log
          const parsedLog = contract.interface.parseLog(log);
          if (parsedLog && parsedLog.name === "ProductCertificateMinted") {
            return parsedLog.args.tokenId.toString();
          }
        } catch (error) {
          // Continue to next log if parsing fails
          continue;
        }
      }
    }
    
    // Method 3: Fallback - use transaction index or other method
    // If your contract uses auto-incrementing token IDs, you might use:
    const totalSupply = await productCertificate.totalSupply();
    return (totalSupply - 1).toString(); // Assuming the last minted token
    
    // Or if you know it's the first mint:
    // return "0";
  }
});