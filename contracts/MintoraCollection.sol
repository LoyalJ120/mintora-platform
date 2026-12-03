// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * Mintora starter ERC-721 collection.
 * Public self-mint; the creator can mint only to their own wallet.
 * This source is not audited. Review and test before deploying to Mainnet.
 */
contract MintoraCollection is ERC721URIStorage, Ownable {
    uint256 private _nextTokenId = 1;

    constructor(address initialOwner)
        ERC721("Mintora Collection", "MINT")
        Ownable(initialOwner)
    {}

    function safeMint(address to, string memory uri)
        external
        returns (uint256 tokenId)
    {
        require(to != address(0), "Mintora: zero address");
        require(to == msg.sender, "Mintora: can only mint to yourself");
        require(bytes(uri).length > 0, "Mintora: empty token URI");
        tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
    }
}
