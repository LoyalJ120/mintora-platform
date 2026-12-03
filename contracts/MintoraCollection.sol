// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
interface IAggregatorV3 {
    function latestRoundData() external view returns (
        uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound
    );
}

/**
 * Mintora creator-owned ERC-721 collection.
 * First mint per collection is free. Subsequent mints require the ETH
 * equivalent of USD 2, sent to Mintora's fee recipient.
 * Starter implementation; not audited. Test on a testnet and obtain review
 * before using with valuable assets or deploying to Mainnet.
 */
contract MintoraCollection is ERC721URIStorage, Ownable {
    address public constant FEE_RECIPIENT = 0x2f88c200659fe0faa33ad0cab69315ef94bf1e6d;
    IAggregatorV3 public constant ETH_USD_FEED =
        IAggregatorV3(0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419);

    uint256 private _nextTokenId = 1;
    uint256 public mintCount;

    constructor(string memory collectionName, string memory collectionSymbol, address initialOwner)
        ERC721(collectionName, collectionSymbol)
        Ownable(initialOwner)
    {}

    /// @notice Current ETH amount (wei) equal to USD 2 using Chainlink ETH/USD.
    function mintFeeWei() public view returns (uint256) {
        (, int256 answer, , uint256 updatedAt, ) = ETH_USD_FEED.latestRoundData();
        require(answer > 0 && updatedAt != 0 && block.timestamp - updatedAt <= 1 hours,
            "Mintora: stale ETH/USD price");
        // Chainlink ETH/USD feed has 8 decimals; output is in wei.
        return (2 * 1e18 * 1e8) / uint256(answer);
    }

    function safeMint(address to, string memory uri)
        external
        payable
        returns (uint256 tokenId)
    {
        require(msg.sender == owner(), "Mintora: creator only");
        require(to != address(0), "Mintora: zero address");
        require(bytes(uri).length > 0, "Mintora: empty token URI");

        uint256 fee = mintCount == 0 ? 0 : mintFeeWei();
        require(msg.value >= fee, "Mintora: insufficient ETH fee");

        // Increment before external transfer; any failure reverts the full transaction.
        mintCount++;
        if (fee > 0) {
            (bool sent, ) = payable(FEE_RECIPIENT).call{value: fee}("");
            require(sent, "Mintora: fee transfer failed");
        }
        tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        // Return any accidental overpayment to the caller.
        if (msg.value > fee) {
            (bool refunded, ) = payable(msg.sender).call{value: msg.value - fee}("");
            require(refunded, "Mintora: refund failed");
        }
    }
}
