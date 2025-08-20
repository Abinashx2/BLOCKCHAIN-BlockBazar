const { ethers } = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  
  // Get balance - choose ONE of these methods:
  // Method 1: Using the provider directly
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH");
  
  // OR Method 2: Using the signer's getBalance() (if available in your version)
  // console.log("Account balance:", ethers.formatEther(await deployer.getBalance()), "ETH");

  // Deploy the ProductCertificate contract
  const ProductCertificate = await ethers.getContractFactory("ProductCertificate");
  const productCertificate = await ProductCertificate.deploy();

  // Wait for deployment - MODERN SYNTAX
  await productCertificate.waitForDeployment();
  
  // Get the address - MODERN SYNTAX
  const contractAddress = await productCertificate.getAddress();
  console.log("ProductCertificate deployed to:", contractAddress);

  // Save the contract address to a file for later use
  fs.writeFileSync(
    "deployment.json",
    JSON.stringify({
      address: contractAddress,
      network: "localhost",
      timestamp: new Date().toISOString()
    }, null, 2)
  );

  console.log("Deployment details saved to deployment.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });