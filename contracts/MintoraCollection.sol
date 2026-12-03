// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * Mintora creator-owned ERC-721 collection.
 * TEMPORARY MAINNET VALIDATION MODE: no Mintora platform fee is charged.
 * Wallet pays normal Ethereum Mainnet gas. Not audited; use at your own risk.
 */
contract MintoraCollection is ERC721URIStorage, Ownable {
    uint256 private _nextTokenId = 1;

    constructor(string memory collectionName, string memory collectionSymbol, address initialOwner)
        ERC721(collectionName, collectionSymbol)
        Ownable(initialOwner)
    {}

    function safeMint(address to, string memory uri)
        external
        returns (uint256 tokenId)
    {
        require(msg.sender == owner(), "Mintora: creator only");
        require(to != address(0), "Mintora: zero address");
        require(bytes(uri).length > 0, "Mintora: empty token URI");
        tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
    }
}
