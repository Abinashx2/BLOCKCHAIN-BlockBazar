// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract ProductCertificate is ERC721, ERC721URIStorage, Ownable {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIdCounter;
    
    // Marketplace contract address (if transfers are restricted)
    address public marketplaceAddress;
    
    // Product status tracking
    enum ProductStatus { Manufactured, Shipped, Delivered }
    
    // Product information
    struct ProductInfo {
        bytes32 productHash; // Hash of SKU/serial number
        ProductStatus status;
        bool isTransferLocked;
        address manufacturer;
    }
    
    // Mapping from token ID to product information
    mapping(uint256 => ProductInfo) public productInfo;
    
    // Events
    event ProductCertificateMinted(
        uint256 indexed tokenId, 
        bytes32 productHash, 
        address indexed manufacturer
    );
    event ProductStatusUpdated(
        uint256 indexed tokenId, 
        ProductStatus status
    );
    event MarketplaceAddressUpdated(address marketplaceAddress);
    
    constructor() ERC721("ProductCertificate", "PRDCERT") {}
    
    /**
     * @dev Mint a new product certificate NFT
     * @param productHash Hash of the product's SKU/serial number
     * @param tokenURI Metadata URI for the NFT
     * @param transferLocked Whether transfers should be locked until delivery
     */
    function mintCertificate(
        bytes32 productHash, 
        string memory tokenURI,
        bool transferLocked
    ) public onlyOwner returns (uint256) {
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        
        _mint(msg.sender, tokenId);
        _setTokenURI(tokenId, tokenURI);
        
        productInfo[tokenId] = ProductInfo({
            productHash: productHash,
            status: ProductStatus.Manufactured,
            isTransferLocked: transferLocked,
            manufacturer: msg.sender
        });
        
        emit ProductCertificateMinted(tokenId, productHash, msg.sender);
        return tokenId;
    }
    
    /**
     * @dev Update product status (manufacturer only)
     * @param tokenId The token ID to update
     * @param status The new status
     */
    function updateProductStatus(uint256 tokenId, ProductStatus status) public {
        require(
            _isApprovedOrOwner(_msgSender(), tokenId) || _msgSender() == owner(),
            "Not approved or owner"
        );
        
        productInfo[tokenId].status = status;
        
        // If delivered, unlock transfers if they were locked
        if (status == ProductStatus.Delivered) {
            productInfo[tokenId].isTransferLocked = false;
        }
        
        emit ProductStatusUpdated(tokenId, status);
    }
    
    /**
     * @dev Set the marketplace address for restricted transfers
     * @param _marketplaceAddress Address of the marketplace contract
     */
    function setMarketplaceAddress(address _marketplaceAddress) public onlyOwner {
        marketplaceAddress = _marketplaceAddress;
        emit MarketplaceAddressUpdated(_marketplaceAddress);
    }
    
    /**
     * @dev Override transfer function to implement restrictions
     */
    function _beforeTokenTransfer(
        address from,
        address to,
        uint256 tokenId,
        uint256 batchSize
    ) internal virtual override {
        super._beforeTokenTransfer(from, to, tokenId, batchSize);
        
        // Allow minting and burning regardless of restrictions
        if (from == address(0) || to == address(0)) {
            return;
        }
        
        // Check if transfers are locked
        if (productInfo[tokenId].isTransferLocked) {
            revert("Transfers locked until product is delivered");
        }
        
        // If marketplace is set, only allow transfers through marketplace
        if (marketplaceAddress != address(0) && _msgSender() != marketplaceAddress) {
            revert("Transfers must go through the marketplace");
        }
    }
    
    /**
     * @dev Get product information for a token
     * @param tokenId The token ID to query
     */
    function getProductInfo(uint256 tokenId) public view returns (
        bytes32 productHash,
        ProductStatus status,
        bool isTransferLocked,
        address manufacturer
    ) {
        ProductInfo memory info = productInfo[tokenId];
        return (
            info.productHash,
            info.status,
            info.isTransferLocked,
            info.manufacturer
        );
    }
    
    // The following functions are overrides required by Solidity.
    
    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        super._burn(tokenId);
    }
    
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }
    
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}